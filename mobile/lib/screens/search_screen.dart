import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/openrouter.dart';
import '../services/storage.dart';
import '../theme.dart';
import '../widgets/markdown_view.dart';

class SearchScreen extends StatefulWidget {
  final String activeModel;
  final VoidCallback onNeedKey;

  const SearchScreen({
    super.key,
    required this.activeModel,
    required this.onNeedKey,
  });

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final TextEditingController _query = TextEditingController();
  bool _searching = false;
  String _answer = '';
  String _meta = '';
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

    final apiKey = await NexoraStorage.getApiKey();
    if (apiKey.isEmpty) {
      widget.onNeedKey();
      return;
    }

    setState(() {
      _searching = true;
      _answer = '';
      _error = '';
      _meta = '${widget.activeModel} · web search';
      _citations = const [];
    });

    final client = http.Client();
    _client = client;

    await for (final chunk in OpenRouterClient.streamChat(
      apiKey: apiKey,
      model: widget.activeModel,
      webSearch: true,
      client: client,
      messages: [
        {
          'role': 'system',
          'content': 'Answer concisely with up-to-date web facts and cite sources clearly.',
        },
        {'role': 'user', 'content': q},
      ],
    )) {
      if (!mounted) break;
      setState(() {
        if (chunk.model != null) _meta = '${chunk.model} · web search';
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
    final uri = Uri.parse('$base${Uri.encodeComponent(q.isEmpty ? 'Nexora AI' : q)}');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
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
                  'Grounded AI Web Search',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Streams real-time web answers using OpenRouter’s openrouter:web_search tool with clickable citations.',
                  style: TextStyle(fontSize: 13.5, color: NexoraColors.textSecondary, height: 1.45),
                ),
                const SizedBox(height: 12),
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
                          : const Text('Search'),
                    ),
                  ],
                ),
                if (_error.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: NexoraColors.danger.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: NexoraColors.danger.withValues(alpha: 0.4)),
                    ),
                    child: Text(_error, style: const TextStyle(color: Color(0xFFFECACA))),
                  ),
                ],
                if (_answer.isNotEmpty || _searching) ...[
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: NexoraColors.bg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: NexoraColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _meta.toUpperCase(),
                          style: const TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            color: NexoraColors.textMuted,
                          ),
                        ),
                        const SizedBox(height: 8),
                        if (_answer.isEmpty)
                          const Text('Searching the web…', style: TextStyle(color: NexoraColors.textSecondary))
                        else
                          NexoraMarkdownView(text: _answer),
                        if (_citations.isNotEmpty) CitationCards(citations: _citations),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Quick Browser Search',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: NexoraColors.textSecondary),
                ),
                const SizedBox(height: 10),
                Row(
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
                        child: const Text('Brave'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
