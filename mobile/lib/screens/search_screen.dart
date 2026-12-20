import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/nexora_client.dart';
import '../services/storage.dart';
import '../theme.dart';
import '../widgets/markdown_view.dart';

class SearchScreen extends StatefulWidget {
  final String activeModelId;
  final VoidCallback onOpenSettings;

  const SearchScreen({
    super.key,
    required this.activeModelId,
    required this.onOpenSettings,
  });

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final TextEditingController _query = TextEditingController();
  bool _searching = false;
  String _answer = '';
  String _error = '';
  List<Citation> _citations = const [];
  http.Client? _client;

  @override
  void dispose() {
    _client?.close();
    _query.dispose();
    super.dispose();
  }

  Future<void> _search() async {
    final q = _query.text.trim();
    if (q.isEmpty || _searching) return;

    final cloudUrl = await NexoraStorage.getCloudUrl();
    final apiKey = await NexoraStorage.getApiKey();
    if (cloudUrl.isEmpty && apiKey.isEmpty) {
      widget.onOpenSettings();
      return;
    }

    HapticFeedback.lightImpact();
    setState(() {
      _searching = true;
      _answer = '';
      _error = '';
      _citations = const [];
    });

    final client = http.Client();
    _client = client;

    await for (final chunk in NexoraClient.streamChat(
      modelId: widget.activeModelId,
      webSearch: true,
      client: client,
      messages: [
        {
          'role': 'system',
          'content': 'Answer concisely with up-to-date verified web facts and cite sources clearly.',
        },
        {'role': 'user', 'content': q},
      ],
    )) {
      if (!mounted) break;
      setState(() {
        if (chunk.text != null) _answer += chunk.text!;
        if (chunk.citations != null && chunk.citations!.isNotEmpty) {
          _citations = chunk.citations!;
        }
        if (chunk.error != null) _error = chunk.error!;
        if (chunk.done) _searching = false;
      });
    }

    client.close();
    _client = null;
    if (mounted) setState(() => _searching = false);
  }

  Future<void> _openEngine(String base) async {
    final q = _query.text.trim();
    final uri = Uri.parse('$base${Uri.encodeComponent(q.isEmpty ? 'Nexora' : q)}');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: const RadialGradient(
              center: Alignment(0.8, -0.9),
              radius: 1.2,
              colors: [Color(0xFF102A3D), NexoraColors.surface],
            ),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: NexoraColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Nexora Web Research',
                style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, letterSpacing: -0.3),
              ),
              const SizedBox(height: 6),
              const Text(
                'Ask anything current and get a crisp AI brief backed by real clickable sources.',
                style: TextStyle(fontSize: 13.5, color: NexoraColors.textSecondary, height: 1.48),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _query,
                      onSubmitted: (_) => _search(),
                      decoration: const InputDecoration(hintText: 'Ask a live web question…'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton(
                    onPressed: _searching ? null : _search,
                    child: _searching
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2, color: NexoraColors.accentInk),
                          )
                        : const Icon(Icons.search_rounded, size: 22),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (_error.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: NexoraColors.danger.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: NexoraColors.danger.withValues(alpha: 0.45)),
            ),
            child: Text(_error, style: const TextStyle(color: Color(0xFFFECACA))),
          ),
        ],
        if (_answer.isNotEmpty || _searching) ...[
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${NexoraStorage.tierForId(widget.activeModelId).label.toUpperCase()} · LIVE BRIEF',
                    style: const TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.8,
                      color: NexoraColors.accentIce,
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (_answer.isEmpty)
                    const Text('Gathering verified sources…', style: TextStyle(color: NexoraColors.textSecondary))
                  else
                    NexoraMarkdownView(text: _answer),
                  if (_citations.isNotEmpty) CitationCards(citations: _citations),
                ],
              ),
            ),
          ),
        ],
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => _openEngine('https://duckduckgo.com/?q='),
                    child: const Text('DuckDuckGo'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => _openEngine('https://search.brave.com/search?q='),
                    child: const Text('Brave Search'),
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
