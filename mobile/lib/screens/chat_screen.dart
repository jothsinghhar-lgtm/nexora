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
  bool _isNearBottom = true;
  bool _showScrollBtn = false;
  http.Client? _activeClient;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    _load();
  }

  @override
  void dispose() {
    _activeClient?.close();
    _scroll.removeListener(_onScroll);
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!_scroll.hasClients) return;
    final distance = _scroll.position.maxScrollExtent - _scroll.position.pixels;
    final nearBottom = distance < 120;
    if (nearBottom != _isNearBottom || (_showScrollBtn != (!nearBottom && _messages.isNotEmpty))) {
      setState(() {
        _isNearBottom = nearBottom;
        _showScrollBtn = !nearBottom && _messages.isNotEmpty;
      });
    }
  }

  Future<void> _load() async {
    final loaded = await NexoraStorage.loadChat();
    if (!mounted) return;
    setState(() => _messages = loaded);
    _scrollToBottom(force: true, animate: false);
  }

  void _scrollToBottom({bool force = false, bool animate = true}) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scroll.hasClients) return;
      if (!force && !_isNearBottom) return;
      final target = _scroll.position.maxScrollExtent;
      if (animate) {
        _scroll.animateTo(
          target,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
        );
      } else {
        _scroll.jumpTo(target);
      }
      if (force && _showScrollBtn && mounted) {
        setState(() {
          _isNearBottom = true;
          _showScrollBtn = false;
        });
      }
    });
  }

  void _stop() {
    HapticFeedback.lightImpact();
    _activeClient?.close();
    _activeClient = null;
    if (_streaming && mounted) {
      setState(() => _streaming = false);
    }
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
      isScrollControlled: true,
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
                  'Model',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 12),
                Flexible(
                  child: SingleChildScrollView(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: NexoraStorage.modelTiers.map((tier) {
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
                                    ? Colors.white.withValues(alpha: 0.08)
                                    : NexoraColors.elevated.withValues(alpha: 0.5),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                  color: selected ? Colors.white54 : NexoraColors.border,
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
                                          style: const TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w600,
                                            color: NexoraColors.textPrimary,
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
                                    const Icon(Icons.check_circle_rounded, color: Colors.white, size: 20),
                                ],
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ),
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
      _isNearBottom = true;
      _showScrollBtn = false;
    });
    _scrollToBottom(force: true, animate: true);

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
      _scrollToBottom(animate: false);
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
        label: 'Build an app',
        color: const Color(0xFF38BDF8),
        onTap: () => widget.onNavigateTab(1),
      ),
      (
        icon: Icons.public_rounded,
        label: 'Search the web',
        color: const Color(0xFF10A37F),
        onTap: () => widget.onNavigateTab(3),
      ),
      (
        icon: Icons.movie_outlined,
        label: 'Video script',
        color: const Color(0xFFA78BFA),
        onTap: () => widget.onNavigateTab(2),
      ),
      (
        icon: Icons.lightbulb_outline_rounded,
        label: 'Make a plan',
        color: const Color(0xFFFBBF24),
        onTap: () => _send('Give me a sharp 5-step launch plan for a mobile AI app.'),
      ),
    ];

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'What can I help with?',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.w600,
                letterSpacing: -0.5,
                color: NexoraColors.textPrimary,
              ),
            ),
            const SizedBox(height: 22),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 10,
              runSpacing: 10,
              children: quickActions.map((qa) {
                return InkWell(
                  borderRadius: BorderRadius.circular(999),
                  onTap: () {
                    HapticFeedback.selectionClick();
                    qa.onTap();
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      color: NexoraColors.elevated.withValues(alpha: 0.7),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: NexoraColors.border),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(qa.icon, size: 17, color: qa.color),
                        const SizedBox(width: 8),
                        Text(
                          qa.label,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w500,
                            color: NexoraColors.textPrimary,
                          ),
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
    );
  }

  @override
  Widget build(BuildContext context) {
    final tier = NexoraStorage.tierForId(widget.activeModelId);
    return Column(
      children: [
        // Minimal ChatGPT-style top bar
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          color: NexoraColors.bg,
          child: Row(
            children: [
              InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: _showModelPicker,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        tier.label,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                          color: NexoraColors.textPrimary,
                        ),
                      ),
                      const SizedBox(width: 4),
                      const Icon(
                        Icons.keyboard_arrow_down_rounded,
                        size: 20,
                        color: NexoraColors.textMuted,
                      ),
                    ],
                  ),
                ),
              ),
              const Spacer(),
              if (_messages.isNotEmpty)
                IconButton(
                  onPressed: _clear,
                  tooltip: 'New chat',
                  icon: const Icon(
                    Icons.edit_square,
                    size: 20,
                    color: NexoraColors.textSecondary,
                  ),
                ),
            ],
          ),
        ),

        // Welcome hero or borderless ChatGPT message feed
        Expanded(
          child: _messages.isEmpty
              ? _buildWelcomeHero()
              : Stack(
                  children: [
                    ListView.builder(
                      controller: _scroll,
                      physics: const BouncingScrollPhysics(
                        parent: AlwaysScrollableScrollPhysics(),
                      ),
                      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                      itemCount: _messages.length,
                      itemBuilder: (context, idx) {
                        final msg = _messages[idx];
                        final isUser = msg['role'] == 'user';
                        final isErr = msg['err'] == true;
                        final isLast = idx == _messages.length - 1;
                        final text = (msg['text'] ?? '').toString();
                        final citations = _parseCitations(msg['citations']);

                        if (isUser) {
                          return Align(
                            alignment: Alignment.centerRight,
                            child: Container(
                              constraints: BoxConstraints(
                                maxWidth: MediaQuery.of(context).size.width * 0.78,
                              ),
                              margin: const EdgeInsets.only(bottom: 18),
                              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                              decoration: BoxDecoration(
                                color: NexoraColors.elevated,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: SelectableText(
                                text,
                                style: const TextStyle(
                                  fontSize: 15.5,
                                  height: 1.5,
                                  color: NexoraColors.textPrimary,
                                ),
                              ),
                            ),
                          );
                        }

                        return Container(
                          width: double.infinity,
                          margin: const EdgeInsets.only(bottom: 22),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (isErr)
                                Container(
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    color: NexoraColors.danger.withValues(alpha: 0.14),
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                      color: NexoraColors.danger.withValues(alpha: 0.45),
                                    ),
                                  ),
                                  child: SelectableText(
                                    text,
                                    style: const TextStyle(
                                      fontSize: 15,
                                      height: 1.5,
                                      color: Color(0xFFFECACA),
                                    ),
                                  ),
                                )
                              else if (text.isEmpty && _streaming)
                                const Padding(
                                  padding: EdgeInsets.symmetric(vertical: 8),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      NexoraLogoMark(size: 22),
                                      SizedBox(width: 10),
                                      SizedBox(
                                        width: 14,
                                        height: 14,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: NexoraColors.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                )
                              else
                                NexoraMarkdownView(text: text),
                              if (citations.isNotEmpty) CitationCards(citations: citations),
                              if (!isErr && text.isNotEmpty && !(isLast && _streaming))
                                Padding(
                                  padding: const EdgeInsets.only(top: 8),
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(8),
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
                                    child: const Padding(
                                      padding: EdgeInsets.symmetric(horizontal: 4, vertical: 4),
                                      child: Icon(
                                        Icons.copy_rounded,
                                        size: 16,
                                        color: NexoraColors.textMuted,
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        );
                      },
                    ),
                    if (_showScrollBtn)
                      Positioned(
                        bottom: 10,
                        left: 0,
                        right: 0,
                        child: Center(
                          child: Material(
                            color: NexoraColors.elevated,
                            elevation: 4,
                            shape: StadiumBorder(
                              side: BorderSide(color: NexoraColors.borderStrong),
                            ),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(999),
                              onTap: () => _scrollToBottom(force: true, animate: true),
                              child: const Padding(
                                padding: EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.arrow_downward_rounded,
                                      size: 15,
                                      color: NexoraColors.textPrimary,
                                    ),
                                    SizedBox(width: 4),
                                    Text(
                                      'Latest',
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w500,
                                        color: NexoraColors.textPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
        ),

        // ChatGPT-style floating pill composer
        Container(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
          color: NexoraColors.bg,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
            decoration: BoxDecoration(
              color: NexoraColors.elevated,
              borderRadius: BorderRadius.circular(28),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                IconButton(
                  onPressed: () {
                    HapticFeedback.selectionClick();
                    setState(() => _webSearch = !_webSearch);
                  },
                  tooltip: 'Search the web',
                  style: IconButton.styleFrom(
                    backgroundColor: _webSearch
                        ? Colors.white.withValues(alpha: 0.14)
                        : Colors.transparent,
                  ),
                  icon: Icon(
                    Icons.public_rounded,
                    size: 21,
                    color: _webSearch ? Colors.white : NexoraColors.textMuted,
                  ),
                ),
                Expanded(
                  child: TextField(
                    controller: _input,
                    minLines: 1,
                    maxLines: 5,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) => _send(),
                    style: const TextStyle(fontSize: 15.5, color: NexoraColors.textPrimary),
                    decoration: InputDecoration(
                      filled: false,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 6, vertical: 11),
                      hintText: _webSearch ? 'Search the web…' : 'Ask anything',
                      hintStyle: const TextStyle(color: NexoraColors.textMuted, fontSize: 15.5),
                    ),
                  ),
                ),
                const SizedBox(width: 4),
                ValueListenableBuilder<TextEditingValue>(
                  valueListenable: _input,
                  builder: (context, value, _) {
                    final hasText = value.text.trim().isNotEmpty;
                    final enabled = _streaming || hasText;
                    return InkWell(
                      borderRadius: BorderRadius.circular(999),
                      onTap: _streaming
                          ? _stop
                          : hasText
                              ? () => _send()
                              : null,
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 140),
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: enabled ? Colors.white : Colors.white.withValues(alpha: 0.25),
                        ),
                        child: Icon(
                          _streaming ? Icons.stop_rounded : Icons.arrow_upward_rounded,
                          color: const Color(0xFF0D0D0D),
                          size: 21,
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
