import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'storage.dart';

class Citation {
  final String title;
  final String url;

  const Citation({required this.title, required this.url});

  String get domain {
    final host = Uri.tryParse(url)?.host ?? '';
    return host.replaceFirst(RegExp(r'^www\.'), '');
  }

  Map<String, String> toJson() => {'title': title, 'url': url};
}

class StreamChunk {
  final String? text;
  final String? modelLabel;
  final List<Citation>? citations;
  final String? error;
  final bool done;

  const StreamChunk({
    this.text,
    this.modelLabel,
    this.citations,
    this.error,
    this.done = false,
  });
}

class NexoraClient {
  // Upstream provider URL kept internal to service layer; never surfaced in UI strings.
  static const String _directBase = 'https://openrouter.ai/api/v1';

  static Map<String, String> _directHeaders(String apiKey, {bool sse = false}) => {
        'Authorization': 'Bearer ${apiKey.trim()}',
        'Content-Type': 'application/json',
        'Accept': sse ? 'text/event-stream' : 'application/json',
        'HTTP-Referer': 'https://nexora.studio',
        'X-OpenRouter-Title': 'Nexora',
        'X-Title': 'Nexora',
      };

  static String _friendlyError(int status, String body) {
    if (status == 401) return 'Nexora access is not authorized. Check your Cloud URL or Access Key in Settings.';
    if (status == 402) return 'Nexora usage quota has been reached for this key.';
    if (status == 429) return 'Too many requests right now. Please try again in a moment.';
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map && decoded['error'] is Map) {
        final msg = decoded['error']['message'];
        if (msg is String && msg.isNotEmpty) {
          return msg.replaceAll(RegExp(r'openrouter', caseSensitive: false), 'Nexora');
        }
      } else if (decoded is Map && decoded['error'] is String) {
        return (decoded['error'] as String)
            .replaceAll(RegExp(r'openrouter', caseSensitive: false), 'Nexora');
      }
    } catch (_) {}
    return 'Nexora service returned an error ($status).';
  }

  static List<Citation> _extractCitations(dynamic annotations) {
    if (annotations is! List) return const [];
    final seen = <String>{};
    final out = <Citation>[];
    for (final ann in annotations) {
      if (ann is! Map || ann['type'] != 'url_citation') continue;
      final uc = ann['url_citation'];
      if (uc is! Map) continue;
      final rawUrl = (uc['url'] ?? '').toString().trim();
      final uri = Uri.tryParse(rawUrl);
      if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http')) continue;
      if (!seen.add(rawUrl)) continue;
      out.add(Citation(
        title: (uc['title'] ?? rawUrl).toString().trim(),
        url: rawUrl,
      ));
    }
    return out;
  }

  static Future<String> testCloudConnection(String cloudUrl) async {
    final clean = cloudUrl.trim().replaceAll(RegExp(r'/+$'), '');
    final uri = Uri.tryParse('$clean/api/mobile/models');
    if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http')) {
      throw Exception('Enter a valid http:// or https:// Nexora Cloud URL.');
    }
    final res = await http.get(uri).timeout(const Duration(seconds: 12));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Nexora Cloud returned HTTP ${res.statusCode}.');
    }
    final data = jsonDecode(res.body);
    final configured = data is Map && data['configured'] == true;
    return configured
        ? 'Connected to Nexora Cloud · Keyless mode active'
        : 'Connected, but server key is not configured yet.';
  }

  static Future<String> verifyPersonalKey(String apiKey) async {
    if (apiKey.trim().isEmpty) {
      throw Exception('Enter your Nexora Access Key first.');
    }
    final res = await http
        .get(Uri.parse('$_directBase/key'), headers: _directHeaders(apiKey))
        .timeout(const Duration(seconds: 15));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(_friendlyError(res.statusCode, res.body));
    }
    final decoded = jsonDecode(res.body);
    final data = (decoded is Map && decoded['data'] is Map) ? decoded['data'] as Map : const {};
    final limitRem = data['limit_remaining'];
    final statusStr = limitRem is num
        ? 'Active · \$${limitRem.toStringAsFixed(2)} remaining'
        : (data['is_free_tier'] == true ? 'Active · Free tier ready' : 'Active · Unlimited');
    return 'Nexora Access Key $statusStr';
  }

  static Future<String> completeOnce({
    required String modelId,
    required List<Map<String, String>> messages,
  }) async {
    final cloudUrl = await NexoraStorage.getCloudUrl();
    final apiKey = await NexoraStorage.getApiKey();
    final tier = NexoraStorage.tierForId(modelId);

    late http.Response res;
    if (cloudUrl.isNotEmpty) {
      res = await http
          .post(
            Uri.parse('$cloudUrl/api/mobile/chat'),
            headers: const {'Content-Type': 'application/json', 'Accept': 'application/json'},
            body: jsonEncode({
              'model': tier.id,
              'messages': messages,
              'stream': false,
            }),
          )
          .timeout(const Duration(seconds: 90));
    } else if (apiKey.isNotEmpty) {
      res = await http
          .post(
            Uri.parse('$_directBase/chat/completions'),
            headers: _directHeaders(apiKey),
            body: jsonEncode({
              'model': tier.upstream,
              'messages': messages,
              'stream': false,
            }),
          )
          .timeout(const Duration(seconds: 90));
    } else {
      throw Exception('Connect Nexora Cloud or add an Access Key in Settings to generate.');
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(_friendlyError(res.statusCode, res.body));
    }
    final decoded = jsonDecode(res.body);
    if (decoded is Map &&
        decoded['choices'] is List &&
        (decoded['choices'] as List).isNotEmpty) {
      final first = (decoded['choices'] as List).first;
      if (first is Map && first['message'] is Map) {
        return (first['message']['content'] ?? '').toString();
      }
    }
    throw Exception('Nexora returned an empty response.');
  }

  static Stream<StreamChunk> streamChat({
    required String modelId,
    required List<Map<String, String>> messages,
    required http.Client client,
    bool webSearch = false,
  }) async* {
    final cloudUrl = await NexoraStorage.getCloudUrl();
    final apiKey = await NexoraStorage.getApiKey();
    final tier = NexoraStorage.tierForId(modelId);

    if (cloudUrl.isEmpty && apiKey.isEmpty) {
      yield const StreamChunk(
        error: 'Nexora isn\'t connected yet. Open Settings to link your Nexora Cloud URL (for keyless public apps) or add a Personal Access Key.',
        done: true,
      );
      return;
    }

    try {
      late http.Request req;
      if (cloudUrl.isNotEmpty) {
        req = http.Request('POST', Uri.parse('$cloudUrl/api/mobile/chat'));
        req.headers.addAll(const {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        });
        req.body = jsonEncode({
          'model': tier.id,
          'messages': messages,
          'stream': true,
          'webSearch': webSearch,
        });
      } else {
        req = http.Request('POST', Uri.parse('$_directBase/chat/completions'));
        req.headers.addAll(_directHeaders(apiKey, sse: true));
        req.body = jsonEncode({
          'model': tier.upstream,
          'messages': messages,
          'stream': true,
          if (webSearch) 'tools': [{'type': 'openrouter:web_search'}],
        });
      }

      final streamed = await client.send(req).timeout(const Duration(seconds: 30));
      if (streamed.statusCode < 200 || streamed.statusCode >= 300) {
        final errBody = await streamed.stream.bytesToString();
        yield StreamChunk(error: _friendlyError(streamed.statusCode, errBody), done: true);
        return;
      }

      final citations = <Citation>[];
      final seenUrls = <String>{};
      final lines = streamed.stream
          .transform(utf8.decoder)
          .transform(const LineSplitter());

      await for (final line in lines) {
        if (!line.startsWith('data:')) continue;
        final data = line.substring(5).trim();
        if (data.isEmpty) continue;
        if (data == '[DONE]') break;

        try {
          final json = jsonDecode(data);
          if (json is! Map) continue;
          if (json['error'] is Map) {
            final em = (json['error']['message'] ?? 'Stream error').toString();
            yield StreamChunk(
              error: em.replaceAll(RegExp(r'openrouter', caseSensitive: false), 'Nexora'),
              modelLabel: tier.label,
              done: true,
            );
            return;
          }
          final choices = json['choices'];
          if (choices is List && choices.isNotEmpty && choices.first is Map) {
            final c0 = choices.first as Map;
            final delta = c0['delta'];
            if (delta is Map) {
              final content = delta['content'];
              if (content is String && content.isNotEmpty) {
                yield StreamChunk(text: content, modelLabel: tier.label);
              }
              for (final cit in _extractCitations(delta['annotations'])) {
                if (seenUrls.add(cit.url)) citations.add(cit);
              }
            }
            final msg = c0['message'];
            if (msg is Map) {
              for (final cit in _extractCitations(msg['annotations'])) {
                if (seenUrls.add(cit.url)) citations.add(cit);
              }
            }
          }
        } catch (_) {
          // Ignore keep-alive comments or partial non-JSON lines.
        }
      }

      yield StreamChunk(modelLabel: tier.label, citations: citations, done: true);
    } on http.ClientException {
      yield const StreamChunk(done: true);
    } on TimeoutException {
      yield const StreamChunk(error: 'Connection timed out. Please try again.', done: true);
    } catch (_) {
      yield const StreamChunk(error: 'Could not reach Nexora right now. Check your internet connection.', done: true);
    }
  }
}
