import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../services/nexora_client.dart';
import '../services/storage.dart';
import '../theme.dart';

class BuilderScreen extends StatefulWidget {
  final String activeModelId;
  final VoidCallback onOpenSettings;

  const BuilderScreen({
    super.key,
    required this.activeModelId,
    required this.onOpenSettings,
  });

  @override
  State<BuilderScreen> createState() => _BuilderScreenState();
}

class _BuilderScreenState extends State<BuilderScreen> {
  final TextEditingController _prompt = TextEditingController();
  final TextEditingController _code = TextEditingController();
  WebViewController? _webController;
  bool _generating = false;
  bool _showCode = false;
  String _status = '';
  bool _statusErr = false;

  static const _quickIdeas = [
    'Pomodoro Timer',
    'Tip Calculator',
    'Habit Tracker',
    'Color Palette Picker',
  ];

  @override
  void initState() {
    super.initState();
    try {
      _webController = WebViewController()
        ..setJavaScriptMode(JavaScriptMode.unrestricted)
        ..setBackgroundColor(NexoraColors.bg);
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
    HapticFeedback.lightImpact();
    _code.text = NexoraStorage.defaultBuilderCode;
    await _runPreview();
    setState(() {
      _showCode = false;
      _status = 'Reset to starter app.';
      _statusErr = false;
    });
  }

  Future<void> _generate([String? preset]) async {
    final p = (preset ?? _prompt.text).trim();
    if (p.isEmpty || _generating) return;

    if (preset != null) _prompt.text = preset;
    final cloudUrl = await NexoraStorage.getCloudUrl();
    final apiKey = await NexoraStorage.getApiKey();
    if (cloudUrl.isEmpty && apiKey.isEmpty) {
      widget.onOpenSettings();
      return;
    }

    HapticFeedback.lightImpact();
    setState(() {
      _generating = true;
      _status = 'Building with ${NexoraStorage.tierForId(widget.activeModelId).label}…';
      _statusErr = false;
    });

    try {
      final raw = await NexoraClient.completeOnce(
        modelId: widget.activeModelId,
        messages: [
          {
            'role': 'system',
            'content':
                'Output ONLY a single self-contained HTML5 document with sleek dark UI (#05080e background, #0f1624 cards, #06b6d4 accents), inline <style> and <script>. No external CDN links and no explanation.',
          },
          {'role': 'user', 'content': 'Build a mobile-friendly app: $p'},
        ],
      );
      final html = _stripFence(raw);
      _code.text = html;
      await _runPreview();
      if (!mounted) return;
      setState(() {
        _showCode = false;
        _status = 'App built and running live!';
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
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
          decoration: const BoxDecoration(
            color: NexoraColors.sidebar,
            border: Border(bottom: BorderSide(color: NexoraColors.border)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _prompt,
                      onSubmitted: (_) => _generate(),
                      decoration: const InputDecoration(hintText: 'Describe the app you want to build…'),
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
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: _quickIdeas.map((idea) {
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ActionChip(
                        label: Text(idea, style: const TextStyle(fontSize: 12)),
                        backgroundColor: NexoraColors.surface,
                        side: const BorderSide(color: NexoraColors.border),
                        onPressed: _generating ? null : () => _generate(idea),
                      ),
                    );
                  }).toList(),
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  SegmentedButton<bool>(
                    segments: const [
                      ButtonSegment(value: false, icon: Icon(Icons.visibility_rounded, size: 16), label: Text('Preview')),
                      ButtonSegment(value: true, icon: Icon(Icons.code_rounded, size: 16), label: Text('Code')),
                    ],
                    selected: {_showCode},
                    onSelectionChanged: (sel) async {
                      final next = sel.first;
                      if (!next) await _runPreview();
                      setState(() => _showCode = next);
                    },
                    style: ButtonStyle(
                      backgroundColor: WidgetStateProperty.resolveWith((states) {
                        return states.contains(WidgetState.selected)
                            ? NexoraColors.accent.withValues(alpha: 0.18)
                            : NexoraColors.surface;
                      }),
                      foregroundColor: WidgetStateProperty.resolveWith((states) {
                        return states.contains(WidgetState.selected)
                            ? NexoraColors.accentIce
                            : NexoraColors.textSecondary;
                      }),
                    ),
                  ),
                  const Spacer(),
                  IconButton(
                    tooltip: 'Reset template',
                    onPressed: _reset,
                    icon: const Icon(Icons.refresh_rounded, color: NexoraColors.textMuted),
                  ),
                ],
              ),
              if (_status.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(
                  _status,
                  style: TextStyle(
                    fontSize: 12.5,
                    color: _statusErr ? const Color(0xFFFCA5A5) : NexoraColors.ok,
                  ),
                ),
              ],
            ],
          ),
        ),
        Expanded(
          child: _showCode
              ? Padding(
                  padding: const EdgeInsets.all(14),
                  child: TextField(
                    controller: _code,
                    expands: true,
                    maxLines: null,
                    minLines: null,
                    textAlignVertical: TextAlignVertical.top,
                    style: const TextStyle(fontFamily: 'monospace', fontSize: 13.5, height: 1.5),
                    decoration: const InputDecoration(hintText: '<html>...</html>'),
                  ),
                )
              : (_webController != null
                  ? WebViewWidget(controller: _webController!)
                  : const Center(
                      child: Text(
                        'Live preview runs on Android devices.',
                        style: TextStyle(color: NexoraColors.textMuted),
                      ),
                    )),
        ),
      ],
    );
  }
}
