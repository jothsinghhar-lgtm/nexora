import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/nexora_client.dart';
import '../theme.dart';

class NexoraMarkdownView extends StatelessWidget {
  final String text;
  const NexoraMarkdownView({super.key, required this.text});

  List<TextSpan> _inlineSpans(String line) {
    final spans = <TextSpan>[];
    final regex = RegExp(r'(\*\*[^*]+\*\*|`[^`]+`)');
    int last = 0;
    for (final match in regex.allMatches(line)) {
      if (match.start > last) {
        spans.add(TextSpan(text: line.substring(last, match.start)));
      }
      final tok = match.group(0)!;
      if (tok.startsWith('**')) {
        spans.add(TextSpan(
          text: tok.substring(2, tok.length - 2),
          style: const TextStyle(fontWeight: FontWeight.w700, color: NexoraColors.textPrimary),
        ));
      } else {
        spans.add(TextSpan(
          text: ' ${tok.substring(1, tok.length - 1)} ',
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 13.5,
            color: NexoraColors.accentIce,
            backgroundColor: NexoraColors.bg,
          ),
        ));
      }
      last = match.end;
    }
    if (last < line.length) {
      spans.add(TextSpan(text: line.substring(last)));
    }
    return spans;
  }

  @override
  Widget build(BuildContext context) {
    final blocks = <Widget>[];
    final fenceRegex = RegExp(r'```([\w+-]*)\n?([\s\S]*?)```');
    int cursor = 0;

    void addProse(String segment) {
      for (final rawLine in segment.split('\n')) {
        final line = rawLine.trimRight();
        final trimmed = line.trim();
        if (trimmed.isEmpty) {
          blocks.add(const SizedBox(height: 6));
          continue;
        }
        if (trimmed.startsWith('### ') ||
            trimmed.startsWith('## ') ||
            trimmed.startsWith('# ')) {
          final clean = trimmed.replaceFirst(RegExp(r'^#{1,3}\s+'), '');
          blocks.add(Padding(
            padding: const EdgeInsets.only(top: 8, bottom: 4),
            child: Text(
              clean,
              style: const TextStyle(
                fontSize: 16.5,
                fontWeight: FontWeight.w700,
                letterSpacing: -0.2,
                color: NexoraColors.textPrimary,
              ),
            ),
          ));
        } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          blocks.add(Padding(
            padding: const EdgeInsets.only(left: 2, top: 3, bottom: 3),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 5,
                  height: 5,
                  margin: const EdgeInsets.only(top: 9, right: 10),
                  decoration: const BoxDecoration(
                    color: NexoraColors.accentBright,
                    shape: BoxShape.circle,
                  ),
                ),
                Expanded(
                  child: SelectableText.rich(
                    TextSpan(
                      style: const TextStyle(
                        fontSize: 15.5,
                        height: 1.56,
                        color: NexoraColors.textPrimary,
                      ),
                      children: _inlineSpans(trimmed.substring(2)),
                    ),
                  ),
                ),
              ],
            ),
          ));
        } else {
          blocks.add(Padding(
            padding: const EdgeInsets.symmetric(vertical: 2),
            child: SelectableText.rich(
              TextSpan(
                style: const TextStyle(
                  fontSize: 15.5,
                  height: 1.6,
                  color: NexoraColors.textPrimary,
                ),
                children: _inlineSpans(line),
              ),
            ),
          ));
        }
      }
    }

    for (final match in fenceRegex.allMatches(text)) {
      if (match.start > cursor) {
        addProse(text.substring(cursor, match.start));
      }
      final lang = (match.group(1) ?? '').trim();
      final code = (match.group(2) ?? '').trimRight();
      blocks.add(Container(
        margin: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: NexoraColors.bg,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: NexoraColors.borderStrong),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: const BoxDecoration(
                color: NexoraColors.elevated,
                borderRadius: BorderRadius.vertical(top: Radius.circular(13)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    lang.isEmpty ? 'CODE' : lang.toUpperCase(),
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 11.5,
                      color: NexoraColors.textSecondary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: () {
                      Clipboard.setData(ClipboardData(text: code));
                      HapticFeedback.lightImpact();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Code copied'),
                          duration: Duration(seconds: 1),
                        ),
                      );
                    },
                    child: const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      child: Row(
                        children: [
                          Icon(Icons.copy_rounded, size: 14, color: NexoraColors.accentIce),
                          SizedBox(width: 4),
                          Text('Copy', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: NexoraColors.accentIce)),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.all(14),
              child: SelectableText(
                code,
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 13.5,
                  height: 1.52,
                  color: Color(0xFFE2E8F0),
                ),
              ),
            ),
          ],
        ),
      ));
      cursor = match.end;
    }

    if (cursor < text.length) {
      addProse(text.substring(cursor));
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: blocks,
    );
  }
}

class CitationCards extends StatelessWidget {
  final List<Citation> citations;
  const CitationCards({super.key, required this.citations});

  @override
  Widget build(BuildContext context) {
    if (citations.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.only(bottom: 6),
            child: Text(
              'SOURCES',
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.8,
                color: NexoraColors.textMuted,
              ),
            ),
          ),
          ...citations.map((c) {
            final domain = c.domain.isEmpty ? 'web' : c.domain;
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              child: InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () async {
                  final uri = Uri.tryParse(c.url);
                  if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http')) {
                    await launchUrl(uri, mode: LaunchMode.externalApplication);
                  }
                },
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: NexoraColors.bg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: NexoraColors.border),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 30,
                        height: 30,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: NexoraColors.elevated,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          domain.substring(0, 1).toUpperCase(),
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: NexoraColors.accentIce,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              c.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                                color: NexoraColors.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              domain,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 11.5,
                                color: NexoraColors.accentBright,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(Icons.open_in_new_rounded, size: 16, color: NexoraColors.textMuted),
                    ],
                  ),
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}
