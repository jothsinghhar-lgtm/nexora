import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/openrouter.dart';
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
          style: const TextStyle(fontWeight: FontWeight.w700),
        ));
      } else {
        spans.add(TextSpan(
          text: ' ${tok.substring(1, tok.length - 1)} ',
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 13.5,
            color: NexoraColors.accentBright,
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
            padding: const EdgeInsets.only(top: 6, bottom: 4),
            child: Text(
              clean,
              style: const TextStyle(
                fontSize: 16.5,
                fontWeight: FontWeight.w700,
                color: NexoraColors.textPrimary,
              ),
            ),
          ));
        } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          blocks.add(Padding(
            padding: const EdgeInsets.only(left: 4, top: 2, bottom: 2),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 2, right: 8),
                  child: Text('•', style: TextStyle(color: NexoraColors.accentBright, fontSize: 15)),
                ),
                Expanded(
                  child: SelectableText.rich(
                    TextSpan(
                      style: const TextStyle(
                        fontSize: 15.5,
                        height: 1.55,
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
                  height: 1.58,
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
        margin: const EdgeInsets.symmetric(vertical: 8),
        decoration: BoxDecoration(
          color: NexoraColors.bg,
          borderRadius: BorderRadius.circular(11),
          border: Border.all(color: NexoraColors.borderStrong),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: const BoxDecoration(
                color: NexoraColors.elevated,
                borderRadius: BorderRadius.vertical(top: Radius.circular(10)),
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
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  InkWell(
                    onTap: () {
                      Clipboard.setData(ClipboardData(text: code));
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
                          Icon(Icons.copy_rounded, size: 14, color: NexoraColors.accentBright),
                          SizedBox(width: 4),
                          Text('Copy', style: TextStyle(fontSize: 12, color: NexoraColors.accentBright)),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.all(12),
              child: SelectableText(
                code,
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 13,
                  height: 1.5,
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
      padding: const EdgeInsets.only(top: 10),
      child: Column(
        children: citations.map((c) {
          return Container(
            margin: const EdgeInsets.only(bottom: 6),
            child: InkWell(
              borderRadius: BorderRadius.circular(10),
              onTap: () async {
                final uri = Uri.tryParse(c.url);
                if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http')) {
                  await launchUrl(uri, mode: LaunchMode.externalApplication);
                }
              },
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: NexoraColors.bg,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: NexoraColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      c.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: NexoraColors.accentBright,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      c.url,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 11.5, color: NexoraColors.textMuted),
                    ),
                  ],
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
