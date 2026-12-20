import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../services/openrouter.dart';
import '../services/storage.dart';
import '../theme.dart';

class BuilderScreen extends StatefulWidget {
  final String activeModel;
  final VoidCallback onNeedKey;

  const BuilderScreen({
    super.key,
    required this.activeModel,
    required this.onNeedKey,
  });

  @override
  State<BuilderScreen> createState() => _BuilderScreenState();
}

class _BuilderScreenState extends State<BuilderScreen> {
  final TextEditingController _prompt = TextEditingController();
  final TextEditingController _code = TextEditingController();
  WebViewController? _webController;
  bool _generating = false;
  String _status = '';
  bool _statusErr = false;

  @override
  void initState() {
    super.initState();
    try {
      _webController = WebViewController()
        ..setJavaScriptMode(JavaScriptMode.unrestricted)
        ..setBackgroundColor(const Color(0xFF090D16));
    } catch (_) {
      _webController = null;
    }
    _load();
  }

  @override
  void dispose() {
    _prompt.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final saved = await NexoraStorage.loadBuilderCode();
    if (!mounted) return;
    _code.text = saved;
    await _webController?.loadHtmlString(saved);
  }

  String _stripFence(String raw) {
    final trimmed = raw.trim();
    final m = RegExp(r'```(?:html)?\s*([\s\S]*?)```', caseSensitive: false).firstMatch(trimmed);
    return m != null ? m.group(1)!.trim() : trimmed;
  }

  Future<void> _runPreview() async {
    final html = _code.text;
    await NexoraStorage.saveBuilderCode(html);
    await _webController?.loadHtmlString(html);
  }

  Future<void> _reset() async {
    _code.text = NexoraStorage.defaultBuilderCode;
    await _runPreview();
    setState(() {
      _status = 'Reset to starter sandbox template.';
      _statusErr = false;
    });
  }

  Future<void> _generate() async {
    final p = _prompt.text.trim();
    if (p.isEmpty || _generating) return;

    final apiKey = await NexoraStorage.getApiKey();
    if (apiKey.isEmpty) {
      widget.onNeedKey();
      return;
    }

    setState(() {
      _generating = true;
      _status = 'Generating app with ${widget.activeModel}…';
      _statusErr = false;
    });

    try {
      final raw = await OpenRouterClient.completeOnce(
        apiKey: apiKey,
        model: widget.activeModel,
        messages: [
          {
            'role': 'system',
            'content':
                'Output ONLY a single self-contained HTML5 document with inline <style> and <script>. No external CDN dependencies and no markdown explanation.',
          },
          {'role': 'user', 'content': p},
        ],
      );
      final html = _stripFence(raw);
      _code.text = html;
      await _runPreview();
      if (!mounted) return;
      setState(() {
        _status = 'Generated and loaded live preview!';
        _statusErr = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _status = e.toString().replaceFirst('Exception: ', '');
        _statusErr = true;
      });
    } finally {
      if (mounted) setState(() => _generating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'AI App Builder & Live Sandbox',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Generate complete HTML/CSS/JS apps with OpenRouter, edit code directly, and interact live below.',
                  style: TextStyle(fontSize: 13.5, color: NexoraColors.textSecondary, height: 1.45),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _prompt,
                        decoration: const InputDecoration(
                          hintText: 'Build a dark Pomodoro timer…',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      onPressed: _generating ? null : _generate,
                      child: _generating
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2, color: NexoraColors.accentInk),
                            )
                          : const Text('Build'),
                    ),
                  ],
                ),
                if (_status.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    _status,
                    style: TextStyle(
                      fontSize: 12.5,
                      color: _statusErr ? const Color(0xFFFCA5A5) : NexoraColors.ok,
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                TextField(
                  controller: _code,
                  maxLines: 10,
                  minLines: 7,
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 12.5, height: 1.45),
                  decoration: const InputDecoration(alignLabelWithHint: true),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: _runPreview,
                        icon: const Icon(Icons.play_arrow_rounded, size: 18),
                        label: const Text('Run Preview'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    OutlinedButton(onPressed: _reset, child: const Text('Reset')),
                  ],
                ),
                const SizedBox(height: 12),
                Container(
                  height: 310,
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: NexoraColors.borderStrong),
                  ),
                  child: _webController != null
                      ? WebViewWidget(controller: _webController!)
                      : const Center(
                          child: Text(
                            'Live WebView preview runs on Android devices.',
                            style: TextStyle(color: NexoraColors.textMuted),
                          ),
                        ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
