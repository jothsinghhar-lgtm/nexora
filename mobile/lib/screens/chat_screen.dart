import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import '../services/nexora_client.dart';
import '../services/storage.dart';
import '../theme.dart';
import '../widgets/markdown_view.dart';
import '../widgets/nexora_mark.dart';

class ChatScreen extends StatefulWidget {
  final String activeModelId;
  final bool isConnected;
  final Future<void> Function(String modelId) onModelChanged;
  final void Function(int tabIndex) onNavigateTab;

  const ChatScreen({
    super.key,
    required this.activeModelId,
    required this.isConnected,
    required this.onModelChanged,
    required this.onNavigateTab,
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
    setState(() => _messages = loaded);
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
    HapticFeedback.lightImpact();
    _activeClient?.close();
    _activeClient = null;
  }

  Future<void> _clear() async {
    HapticFeedback.lightImpact();
    _stop();
    setState(() {
      _streaming = false;
      _messages = [];
    });
    await NexoraStorage.saveChat(_messages);
  }

  void _showModelPicker() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: NexoraColors.sidebar,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 14, 18, 18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    margin: const EdgeInsets.only(bottom: 14),
                    decoration: BoxDecoration(
                      color: NexoraColors.borderStrong,
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                ),
                const Text(
                  'Choose Nexora Intelligence',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 12),
                ...NexoraStorage.modelTiers.map((tier) {
                  final selected = tier.id == widget.activeModelId;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () {
                        HapticFeedback.selectionClick();
                        Navigator.pop(ctx);
                        widget.onModelChanged(tier.id);
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(
                          color: selected
                              ? NexoraColors.accent.withValues(alpha: 0.14)
                              : NexoraColors.surface,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: selected ? NexoraColors.accentBright : NexoraColors.border,
                          ),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    tier.label,
                                    style: TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w700,
                                      color: selected
                                          ? NexoraColors.accentIce
                                          : NexoraColors.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    tier.subtitle,
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      color: NexoraColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (selected)
                              const Icon(Icons.check_circle_rounded, color: NexoraColors.accentBright, size: 20),
                          ],
                        ),
                      ),
                    ),
                  );
                }),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _send([String? overrideText]) async {
    final text = (overrideText ?? _input.text).trim();
    if (text.isEmpty || _streaming) return;

    if (!widget.isConnected) {
      HapticFeedback.mediumImpact();
      widget.onNavigateTab(4);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Connect Nexora Cloud or add an Access Key in Settings to start.'),
        ),
      );
      return;
    }

    HapticFeedback.lightImpact();
    _input.clear();
    final tier = NexoraStorage.tierForId(widget.activeModelId);
    final userMsg = {'role': 'user', 'meta': 'You', 'text': text};
    final botMsg = <String, dynamic>{
      'role': 'assistant',
      'meta': '${tier.label}${_webSearch ? ' · Web' : ''}',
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

    await for (final chunk in NexoraClient.streamChat(
      modelId: widget.activeModelId,
      messages: apiMessages,
      client: client,
      webSearch: _webSearch,
    )) {
      if (!mounted) break;
      setState(() {
        if (chunk.text != null) {
          botMsg['text'] = '${botMsg['text']}${chunk.text}';
        }
        if (chunk.citations != null && chunk.citations!.isNotEmpty) {
          botMsg['citations'] = chunk.citations!.map((c) => c.toJson()).toList();
        }
        if (chunk.error != null) {
          botMsg['err'] = true;
          botMsg['meta'] = 'Nexora Notice';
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

  Widget _buildWelcomeHero() {
    final quickActions = [
      (
        icon: Icons.code_rounded,
        title: 'Build an App',
        sub: 'Interactive HTML/JS sandbox',
        onTap: () => widget.onNavigateTab(1),
      ),
      (
        icon: Icons.public_rounded,
        title: 'Search the Web',
        sub: 'Live answers with sources',
        onTap: () => widget.onNavigateTab(3),
      ),
      (
        icon: Icons.movie_rounded,
        title: 'Video Script',
        sub: 'Draft a 4-scene storyboard',
        onTap: () => widget.onNavigateTab(2),
      ),
      (
        icon: Icons.auto_awesome_rounded,
        title: 'Ask Nexora',
        sub: 'Design a startup launch plan',
        onTap: () => _send('Give me a sharp 5-step launch plan for a mobile AI app.'),
      ),
    ];

    return Container(
      decoration: BoxDecoration(
        gradient: RadialGradient(
          center: const Alignment(0, -0.7),
          radius: 0.95,
          colors: [
            NexoraColors.accent.withValues(alpha: 0.14),
            NexoraColors.bg,
          ],
        ),
      ),
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const NexoraLogoMark(size: 68),
              const SizedBox(height: 18),
              const Text(
                'What should we build?',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 27,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.7,
                  color: NexoraColors.textPrimary,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Fast streaming intelligence for chat, live apps, web research, and video scripts.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 14.5,
                  height: 1.5,
                  color: NexoraColors.textSecondary,
                ),
              ),
              const SizedBox(height: 24),
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: 1.32,
                children: quickActions.map((qa) {
                  return InkWell(
                    borderRadius: BorderRadius.circular(18),
                    onTap: () {
                      HapticFeedback.selectionClick();
                      qa.onTap();
                    },
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        gradient: NexoraColors.cardSheen,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: NexoraColors.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            width: 34,
                            height: 34,
                            decoration: BoxDecoration(
                              color: NexoraColors.accent.withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Icon(qa.icon, size: 18, color: NexoraColors.accentIce),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                qa.title,
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: NexoraColors.textPrimary,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                qa.sub,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: NexoraColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final tier = NexoraStorage.tierForId(widget.activeModelId);
    return Column(
      children: [
        // Top minimal model bar
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: const BoxDecoration(
            color: NexoraColors.sidebar,
            border: Border(bottom: BorderSide(color: NexoraColors.border)),
          ),
          child: Row(
            children: [
              InkWell(
                borderRadius: BorderRadius.circular(999),
                onTap: _showModelPicker,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                  decoration: BoxDecoration(
                    color: NexoraColors.surface,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: NexoraColors.borderStrong),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: widget.isConnected ? NexoraColors.ok : NexoraColors.warn,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        tier.label,
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(width: 4),
                      const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: NexoraColors.textMuted),
                    ],
                  ),
                ),
              ),
              const Spacer(),
              if (_messages.isNotEmpty)
                IconButton(
                  onPressed: _clear,
                  tooltip: 'New chat',
                  icon: const Icon(Icons.edit_note_rounded, size: 22, color: NexoraColors.textSecondary),
                ),
            ],
          ),
        ),

        // Welcome hero or streaming message list
        Expanded(
          child: _messages.isEmpty
              ? _buildWelcomeHero()
              : ListView.builder(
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
                        margin: const EdgeInsets.only(bottom: 14),
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                        decoration: BoxDecoration(
                          gradient: isUser
                              ? const LinearGradient(
                                  colors: [Color(0xFF17263E), Color(0xFF132035)],
                                )
                              : null,
                          color: isErr
                              ? NexoraColors.danger.withValues(alpha: 0.14)
                              : isUser
                                  ? null
                                  : NexoraColors.surface,
                          borderRadius: BorderRadius.only(
                            topLeft: const Radius.circular(18),
                            topRight: const Radius.circular(18),
                            bottomLeft: Radius.circular(isUser ? 18 : 5),
                            bottomRight: Radius.circular(isUser ? 5 : 18),
                          ),
                          border: Border.all(
                            color: isErr
                                ? NexoraColors.danger.withValues(alpha: 0.45)
                                : isUser
                                    ? NexoraColors.borderStrong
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
                                      letterSpacing: 0.7,
                                      color: NexoraColors.textMuted,
                                    ),
                                  ),
                                ),
                                if (!isUser && !isErr && text.isNotEmpty)
                                  InkWell(
                                    onTap: () {
                                      Clipboard.setData(ClipboardData(text: text));
                                      HapticFeedback.lightImpact();
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(
                                          content: Text('Copied'),
                                          duration: Duration(seconds: 1),
                                        ),
                                      );
                                    },
                                    child: const Text(
                                      'Copy',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        color: NexoraColors.accentIce,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 7),
                            if (isUser || isErr)
                              SelectableText(
                                text,
                                style: TextStyle(
                                  fontSize: 15.5,
                                  height: 1.56,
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
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        color: NexoraColors.accentBright,
                                      ),
                                    ),
                                    SizedBox(width: 10),
                                    Text(
                                      'Nexora is thinking…',
                                      style: TextStyle(color: NexoraColors.textSecondary, fontSize: 14),
                                    ),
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

        // Floating pill composer
        Container(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
          decoration: const BoxDecoration(
            color: NexoraColors.sidebar,
            border: Border(top: BorderSide(color: NexoraColors.border)),
          ),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
            decoration: BoxDecoration(
              color: NexoraColors.surface,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: NexoraColors.borderStrong),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                IconButton(
                  onPressed: () {
                    HapticFeedback.selectionClick();
                    setState(() => _webSearch = !_webSearch);
                  },
                  tooltip: 'Toggle live web search',
                  style: IconButton.styleFrom(
                    backgroundColor: _webSearch
                        ? NexoraColors.accent.withValues(alpha: 0.2)
                        : Colors.transparent,
                  ),
                  icon: Icon(
                    Icons.public_rounded,
                    size: 21,
                    color: _webSearch ? NexoraColors.accentIce : NexoraColors.textMuted,
                  ),
                ),
                Expanded(
                  child: TextField(
                    controller: _input,
                    minLines: 1,
                    maxLines: 4,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) => _send(),
                    style: const TextStyle(fontSize: 15.5),
                    decoration: InputDecoration(
                      filled: false,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 11),
                      hintText: _webSearch ? 'Search & ask Nexora…' : 'Message Nexora…',
                    ),
                  ),
                ),
                const SizedBox(width: 4),
                InkWell(
                  borderRadius: BorderRadius.circular(999),
                  onTap: _streaming ? _stop : () => _send(),
                  child: Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: _streaming ? null : NexoraColors.brandGradient,
                      color: _streaming ? NexoraColors.danger.withValues(alpha: 0.18) : null,
                      border: _streaming
                          ? Border.all(color: NexoraColors.danger.withValues(alpha: 0.6))
                          : null,
                    ),
                    child: Icon(
                      _streaming ? Icons.stop_rounded : Icons.arrow_upward_rounded,
                      color: _streaming ? NexoraColors.danger : NexoraColors.accentInk,
                      size: 22,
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
