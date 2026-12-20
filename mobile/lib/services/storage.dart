import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class NexoraStorage {
  static const _kApiKey = 'nexora_openrouter_key';
  static const _kModel = 'nexora_openrouter_model';
  static const _kServerUrl = 'nexora_server_url';
  static const _kChat = 'nexora_chat_history';
  static const _kCode = 'nexora_builder_code';
  static const _kScenes = 'nexora_video_scenes';

  static const String defaultModel = 'openrouter/free';

  static const List<String> presetModels = [
    'openrouter/free',
    'openai/gpt-4o-mini',
    'google/gemini-2.5-flash',
    'anthropic/claude-sonnet-4',
    'deepseek/deepseek-chat',
    'qwen/qwen-2.5-coder-32b-instruct',
  ];

  static const String defaultBuilderCode = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { margin:0; font-family:system-ui,sans-serif; background:#090d16; color:#f1f5f9; display:grid; place-items:center; min-height:280px; text-align:center; padding:20px; }
    button { background:#06b6d4; color:#041016; border:0; padding:12px 22px; border-radius:10px; font-size:15px; font-weight:700; margin-top:14px; }
  </style>
</head>
<body>
  <div>
    <h2 style="margin:0 0 8px;font-size:22px">Nexora Sandbox</h2>
    <p id="lbl" style="color:#94a3b8;margin:0;font-size:16px">Clicks: 0</p>
    <button onclick="c++; document.getElementById('lbl').textContent='Clicks: '+c;">Tap Me</button>
  </div>
  <script>let c = 0;</script>
</body>
</html>''';

  static Future<String> getApiKey() async {
    final prefs = await SharedPreferences.getInstance();
    return (prefs.getString(_kApiKey) ?? '').trim();
  }

  static Future<void> saveApiKey(String key) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kApiKey, key.trim());
  }

  static Future<void> clearApiKey() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kApiKey);
  }

  static String maskKey(String key) {
    final k = key.trim();
    if (k.isEmpty) return '';
    if (k.length <= 12) return '••••••••';
    return '${k.substring(0, 9)}••••${k.substring(k.length - 4)}';
  }

  static Future<String> getModel() async {
    final prefs = await SharedPreferences.getInstance();
    final m = (prefs.getString(_kModel) ?? defaultModel).trim();
    return m.isEmpty ? defaultModel : m;
  }

  static Future<void> saveModel(String model) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kModel, model.trim().isEmpty ? defaultModel : model.trim());
  }

  static Future<String> getServerUrl() async {
    final prefs = await SharedPreferences.getInstance();
    return (prefs.getString(_kServerUrl) ?? '').trim();
  }

  static Future<void> saveServerUrl(String url) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kServerUrl, url.trim().replaceAll(RegExp(r'/+$'), ''));
  }

  static Future<void> clearServerUrl() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kServerUrl);
  }

  static Future<List<Map<String, dynamic>>> loadChat() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_kChat);
    if (raw == null || raw.isEmpty) return [];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List) {
        return decoded
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<void> saveChat(List<Map<String, dynamic>> messages) async {
    final prefs = await SharedPreferences.getInstance();
    final trimmed = messages.length > 40 ? messages.sublist(messages.length - 40) : messages;
    await prefs.setString(_kChat, jsonEncode(trimmed));
  }

  static Future<String> loadBuilderCode() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_kCode) ?? defaultBuilderCode;
  }

  static Future<void> saveBuilderCode(String code) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kCode, code);
  }

  static Future<List<Map<String, dynamic>>> loadScenes() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_kScenes);
    if (raw != null && raw.isNotEmpty) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is List && decoded.isNotEmpty) {
          return decoded
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        }
      } catch (_) {}
    }
    return [
      {
        'title': 'Nexora Intro',
        'caption': 'Native AI studio powered by OpenRouter',
        'duration': 4,
      },
      {
        'title': 'Build & Ship',
        'caption': 'Streaming Chat, Code Sandbox, Storyboards & Web Search',
        'duration': 5,
      },
    ];
  }

  static Future<void> saveScenes(List<Map<String, dynamic>> scenes) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kScenes, jsonEncode(scenes));
  }
}
