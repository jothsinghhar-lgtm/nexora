import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;

class Citation {
  final String title;
  final String url;

  const Citation({required this.title, required this.url});

  Map<String, String> toJson() => {'title': title, 'url': url};
}

class StreamChunk {
  final String? text;
  final String? model;
  final List<Citation>? citations;
  final String? error;
  final bool done;

  const StreamChunk({
    this.text,
    this.model,
    this.citations,
    this.error,
    this.done = false,
  });
}

class OpenRouterClient {
  static const String _baseUrl = 'https://openrouter.ai/api/v1';

  static Map<String, String> _headers(String apiKey, {bool sse = false}) => {
        'Authorization': 'Bearer ${apiKey.trim()}',
        'Content-Type': 'application/json',
        'Accept': sse ? 'text/event-stream' : 'application/json',
        'HTTP-Referer': 'https://nexora.studio',
        'X-OpenRouter-Title': 'Nexora',
        'X-Title': 'Nexora',
      };

  static String _parseError(int status, String body) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map && decoded['error'] is Map) {
        final msg = decoded['error']['message'];
        if (msg is String && msg.isNotEmpty) return msg;
      } else if (decoded is Map && decoded['error'] is String) {
        return decoded['error'] as String;
      }
    } catch (_) {}
    return 'OpenRouter HTTP $status';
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

  static Future<String> verifyKey(String apiKey) async {
    if (apiKey.trim().isEmpty) {
      throw Exception('Enter an OpenRouter API key first.');
    }
    final res = await http
        .get(Uri.parse('$_baseUrl/key'), headers: _headers(apiKey))
        .timeout(const Duration(seconds: 15));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(_parseError(res.statusCode, res.body));
    }
    final decoded = jsonDecode(res.body);
    final data = (decoded is Map && decoded['data'] is Map) ? decoded['data'] as Map : const {};
    final usage = data['usage'] is num ? '\$${(data['usage'] as num).toStringAsFixed(4)}' : 'n/a';
    final limitRem = data['limit_remaining'];
    final limitStr = limitRem is num
        ? '\$${limitRem.toStringAsFixed(2)} left'
        : (data['is_free_tier'] == true ? 'free tier' : 'unlimited');
    return 'Valid key · Usage: $usage · Limit: $limitStr';
  }

  static Future<List<String>> listModels(String apiKey) async {
    if (apiKey.trim().isEmpty) {
      throw Exception('Save an OpenRouter API key first.');
    }
    final res = await http
        .get(Uri.parse('$_baseUrl/models'), headers: _headers(apiKey))
        .timeout(const Duration(seconds: 20));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(_parseError(res.statusCode, res.body));
    }
    final decoded = jsonDecode(res.body);
    final data = (decoded is Map && decoded['data'] is List) ? decoded['data'] as List : const [];
    final ids = <String>{'openrouter/free'};
    for (final item in data.take(100)) {
      if (item is Map && item['id'] is String && (item['id'] as String).isNotEmpty) {
        ids.add(item['id'] as String);
      }
    }
    return ids.toList();
  }

  static Future<String> completeOnce({
    required String apiKey,
    required String model,
    required List<Map<String, String>> messages,
  }) async {
    if (apiKey.trim().isEmpty) {
      throw Exception('No OpenRouter API key saved. Add one on the API Key tab.');
    }
    final res = await http
        .post(
          Uri.parse('$_baseUrl/chat/completions'),
          headers: _headers(apiKey),
          body: jsonEncode({
            'model': model,
            'messages': messages,
            'stream': false,
          }),
        )
        .timeout(const Duration(seconds: 90));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(_parseError(res.statusCode, res.body));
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
    throw Exception('OpenRouter returned an empty response.');
  }

  static Stream<StreamChunk> streamChat({
    required String apiKey,
    required String model,
    required List<Map<String, String>> messages,
    required http.Client client,
    bool webSearch = false,
  }) async* {
    if (apiKey.trim().isEmpty) {
      yield const StreamChunk(
        error: 'No OpenRouter API key saved. Add one on the API Key tab.',
        done: true,
      );
      return;
    }

    final payload = <String, dynamic>{
      'model': model,
      'messages': messages,
      'stream': true,
      if (webSearch) 'tools': [{'type': 'openrouter:web_search'}],
    };

    try {
      final req = http.Request('POST', Uri.parse('$_baseUrl/chat/completions'));
      req.headers.addAll(_headers(apiKey, sse: true));
      req.body = jsonEncode(payload);

      final streamed = await client.send(req).timeout(const Duration(seconds: 30));
      if (streamed.statusCode < 200 || streamed.statusCode >= 300) {
        final errBody = await streamed.stream.bytesToString();
        yield StreamChunk(error: _parseError(streamed.statusCode, errBody), done: true);
        return;
      }

      String? resolvedModel;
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
            yield StreamChunk(error: em, model: resolvedModel, done: true);
            return;
          }
          if (resolvedModel == null && json['model'] is String) {
            resolvedModel = json['model'] as String;
          }
          final choices = json['choices'];
          if (choices is List && choices.isNotEmpty && choices.first is Map) {
            final c0 = choices.first as Map;
            final delta = c0['delta'];
            if (delta is Map) {
              final content = delta['content'];
              if (content is String && content.isNotEmpty) {
                yield StreamChunk(text: content, model: resolvedModel);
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
          // Ignore keep-alive or partial non-JSON SSE lines.
        }
      }

      yield StreamChunk(
        model: resolvedModel,
        citations: citations,
        done: true,
      );
    } on http.ClientException {
      // Request likely cancelled via Stop button.
      yield const StreamChunk(done: true);
    } on TimeoutException {
      yield const StreamChunk(error: 'Request timed out. Try a faster model.', done: true);
    } catch (e) {
      yield StreamChunk(error: e.toString(), done: true);
    }
  }
}
