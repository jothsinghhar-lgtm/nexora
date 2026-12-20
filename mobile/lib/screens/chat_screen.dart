import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import '../services/openrouter.dart';
import '../services/storage.dart';
import '../theme.dart';
import '../widgets/markdown_view.dart';

class ChatScreen extends StatefulWidget {
  final VoidCallback onNeedKey;
  final String activeModel;
  final bool hasKey;

  const ChatScreen({
    super.key,
    required this.onNeedKey,
    required this.activeModel,
    required this.hasKey,
  });

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final TextEditingController _input = TextEditingController();
  final ScrollController _scroll = ScrollController();
  List<Map<String, dynamic>> _messages = [];
  bool _webSearch = false;
  bool _streaming = false;
  http.Client? _activeClient;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _activeClient?.close();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final loaded = await NexoraStorage.loadChat();
    if (!mounted) return;
    setState(() {
      _messages = loaded.isNotEmpty
          ? loaded
          : [
              {
                'role': 'assistant',
                'meta': 'Nexora',
                'text':
                    'Welcome! Responses stream live token-by-token once your **OpenRouter API key** is saved in the **API Key** tab.',
              }
            ];
    });
    _scrollToBottom();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(
          _scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOut,
        );
      }
    });
  }

  void _stop() {
    _activeClient?.close();
    _activeClient = null;
  }

  Future<void> _clear() async {
    _stop();
    setState(() {
      _streaming = false;
      _messages = [];
    });
    await NexoraStorage.saveChat(_messages);
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _streaming) return;

    final apiKey = await NexoraStorage.getApiKey();
    if (apiKey.isEmpty) {
      widget.onNeedKey();
      return;
    }

    _input.clear();
    final userMsg = {'role': 'user', 'meta': 'You', 'text': text};
    final botMsg = <String, dynamic>{
      'role': 'assistant',
      'meta': '${widget.activeModel}${_webSearch ? ' · web' : ''}',
      'text': '',
      'citations': <Map<String, String>>[],
    };

    final historyPayload = _messages
        .where((m) => m['err'] != true && (m['role'] == 'user' || m['role'] == 'assistant'))
        .toList();
    final recent = historyPayload.length > 14
        ? historyPayload.sublist(historyPayload.length - 14)
        : historyPayload;
    final apiMessages = [
      ...recent.map((m) => {
            'role': m['role'].toString(),
            'content': m['text'].toString(),
          }),
      {'role': 'user', 'content': text},
    ];

    setState(() {
      _messages.add(userMsg);
      _messages.add(botMsg);
      _streaming = true;
    });
    _scrollToBottom();

    final client = http.Client();
    _activeClient = client;

    await for (final chunk in OpenRouterClient.streamChat(
      apiKey: apiKey,
      model: widget.activeModel,
      messages: apiMessages,
      client: client,
      webSearch: _webSearch,
    )) {
      if (!mounted) break;
      setState(() {
        if (chunk.model != null && chunk.model!.isNotEmpty) {
          botMsg['meta'] = '${chunk.model}${_webSearch ? ' · web' : ''}';
        }
        if (chunk.text != null) {
          botMsg['text'] = '${botMsg['text']}${chunk.text}';
        }
        if (chunk.citations != null && chunk.citations!.isNotEmpty) {
          botMsg['citations'] = chunk.citations!.map((c) => c.toJson()).toList();
        }
        if (chunk.error != null) {
          botMsg['err'] = true;
          botMsg['meta'] = 'Error';
          botMsg['text'] = chunk.error!;
        }
        if (chunk.done) {
          if ((botMsg['text'] as String).isEmpty) {
            botMsg['text'] = '(Stopped)';
          }
          _streaming = false;
        }
      });
      _scrollToBottom();
    }

    _activeClient = null;
    client.close();
    if (mounted) {
      setState(() => _streaming = false);
      await NexoraStorage.saveChat(_messages);
    }
  }

  List<Citation> _parseCitations(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((m) => Citation(
              title: (m['title'] ?? '').toString(),
              url: (m['url'] ?? '').toString(),
            ))
        .where((c) => c.url.isNotEmpty)
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: const BoxDecoration(
            color: NexoraColors.surface,
            border: Border(bottom: BorderSide(color: NexoraColors.border)),
          ),
          child: Row(
            children: [
              FilterChip(
                selected: _webSearch,
                onSelected: (v) => setState(() => _webSearch = v),
                label: Text(_webSearch ? 'Web: ON' : 'Web Search'),
                avatar: Icon(
                  Icons.public_rounded,
                  size: 16,
                  color: _webSearch ? NexoraColors.accentBright : NexoraColors.textMuted,
                ),
                selectedColor: NexoraColors.accent.withValues(alpha: 0.18),
                side: BorderSide(
                  color: _webSearch ? NexoraColors.accent : NexoraColors.border,
                ),
                backgroundColor: NexoraColors.bg,
                labelStyle: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: _webSearch ? NexoraColors.accentBright : NexoraColors.textSecondary,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  widget.activeModel,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 11.5,
                    color: NexoraColors.textMuted,
                  ),
                ),
              ),
              IconButton(
                onPressed: _clear,
                tooltip: 'Clear chat',
                icon: const Icon(Icons.delete_outline_rounded, size: 20, color: NexoraColors.textMuted),
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView.builder(
            controller: _scroll,
            padding: const EdgeInsets.all(14),
            itemCount: _messages.length,
            itemBuilder: (context, idx) {
              final msg = _messages[idx];
              final isUser = msg['role'] == 'user';
              final isErr = msg['err'] == true;
              final text = (msg['text'] ?? '').toString();
              final meta = (msg['meta'] ?? (isUser ? 'You' : 'Nexora')).toString();
              final citations = _parseCitations(msg['citations']);

              return Align(
                alignment: isUser ? Alignment.centerRight : Alignment.centerLeft,
                child: Container(
                  width: isUser ? null : double.infinity,
                  constraints: isUser
                      ? BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.84)
                      : null,
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 13),
                  decoration: BoxDecoration(
                    color: isErr
                        ? NexoraColors.danger.withValues(alpha: 0.14)
                        : isUser
                            ? NexoraColors.elevated
                            : NexoraColors.surface,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isErr
                          ? NexoraColors.danger.withValues(alpha: 0.45)
                          : NexoraColors.border,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Flexible(
                            child: Text(
                              meta.toUpperCase(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.5,
                                color: NexoraColors.textMuted,
                              ),
                            ),
                          ),
                          if (!isUser && !isErr && text.isNotEmpty)
                            InkWell(
                              onTap: () {
                                Clipboard.setData(ClipboardData(text: text));
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Response copied'),
                                    duration: Duration(seconds: 1),
                                  ),
                                );
                              },
                              child: const Padding(
                                padding: EdgeInsets.only(left: 8),
                                child: Text(
                                  'Copy',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    color: NexoraColors.accentBright,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      if (isUser || isErr)
                        SelectableText(
                          text,
                          style: TextStyle(
                            fontSize: 15.5,
                            height: 1.55,
                            color: isErr ? const Color(0xFFFECACA) : NexoraColors.textPrimary,
                          ),
                        )
                      else if (text.isEmpty && _streaming)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 6),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2, color: NexoraColors.accentBright),
                              ),
                              SizedBox(width: 10),
                              Text('Thinking…', style: TextStyle(color: NexoraColors.textSecondary, fontSize: 14)),
                            ],
                          ),
                        )
                      else
                        NexoraMarkdownView(text: text),
                      if (citations.isNotEmpty) CitationCards(citations: citations),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
          decoration: const BoxDecoration(
            color: NexoraColors.sidebar,
            border: Border(top: BorderSide(color: NexoraColors.border)),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: TextField(
                  controller: _input,
                  minLines: 1,
                  maxLines: 4,
                  textInputAction: TextInputAction.send,
                  onSubmitted: (_) => _send(),
                  style: const TextStyle(fontSize: 15.5),
                  decoration: InputDecoration(
                    hintText: _webSearch ? 'Ask with live web search…' : 'Message Nexora…',
                  ),
                ),
              ),
              const SizedBox(width: 10),
              if (_streaming)
                OutlinedButton(
                  onPressed: _stop,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: NexoraColors.danger,
                    side: BorderSide(color: NexoraColors.danger.withValues(alpha: 0.5)),
                    minimumSize: const Size(70, 50),
                  ),
                  child: const Text('Stop'),
                )
              else
                ElevatedButton(
                  onPressed: _send,
                  style: ElevatedButton.styleFrom(minimumSize: const Size(72, 50)),
                  child: const Icon(Icons.send_rounded, size: 20),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
