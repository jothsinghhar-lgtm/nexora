import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class NexoraModelTier {
  final String id;
  final String label;
  final String subtitle;
  final String upstream;

  const NexoraModelTier({
    required this.id,
    required this.label,
    required this.subtitle,
    required this.upstream,
  });
}

class NexoraStorage {
  static const _kApiKey = 'nexora_personal_access_key';
  static const _kModel = 'nexora_model_tier';
  static const _kCloudUrl = 'nexora_cloud_endpoint';
  static const _kChat = 'nexora_chat_history_v3';
  static const _kCode = 'nexora_builder_code';
  static const _kScenes = 'nexora_video_scenes';
  static const _kAuthUser = 'nexora_auth_user_v1';

  // Embedded default Cloud Run backend URL (can still be overridden via --dart-define=NEXORA_API_BASE=...).
  static const String envCloudBase = String.fromEnvironment(
    'NEXORA_API_BASE',
    defaultValue: 'https://nexora-10304934844.asia-southeast1.run.app',
  );

  static const String defaultModelId = 'nexora-auto';

  static const List<NexoraModelTier> modelTiers = [
    NexoraModelTier(
      id: 'nexora-auto',
      label: 'Nexora Auto',
      subtitle: 'Balanced smart routing · fast',
      upstream: 'openrouter/free',
    ),
    NexoraModelTier(
      id: 'nexora-auto-code',
      label: 'Nexora Auto Code',
      subtitle: 'Smart coding agent router',
      upstream: 'openrouter/auto-code',
    ),
    NexoraModelTier(
      id: 'nexora-fast',
      label: 'Nexora Fast',
      subtitle: 'Ultra-responsive everyday chat',
      upstream: 'openai/gpt-4o-mini',
    ),
    NexoraModelTier(
      id: 'nexora-flash',
      label: 'Nexora Flash',
      subtitle: 'Quick synthesis & summaries',
      upstream: 'google/gemini-2.5-flash',
    ),
    NexoraModelTier(
      id: 'nexora-pro',
      label: 'Nexora Pro',
      subtitle: 'High-precision writing & logic',
      upstream: 'anthropic/claude-sonnet-4',
    ),
    NexoraModelTier(
      id: 'nexora-coder',
      label: 'Nexora Coder',
      subtitle: 'Apps, UI, and debugging',
      upstream: 'qwen/qwen-2.5-coder-32b-instruct',
    ),
    NexoraModelTier(
      id: 'nexora-deep',
      label: 'Nexora Deep',
      subtitle: 'Structured reasoning & plans',
      upstream: 'deepseek/deepseek-chat',
    ),
    NexoraModelTier(
      id: 'nexora-deepseek-r1',
      label: 'Nexora Reasoning',
      subtitle: 'Deep step-by-step thinking',
      upstream: 'deepseek/deepseek-r1',
    ),
    NexoraModelTier(
      id: 'nexora-kimi',
      label: 'Nexora Kimi',
      subtitle: 'Long-context coding & research',
      upstream: 'moonshotai/kimi-k2',
    ),
    NexoraModelTier(
      id: 'nexora-nemotron',
      label: 'Nexora Nemotron',
      subtitle: 'High-speed open-weight model',
      upstream: 'nvidia/llama-3.1-nemotron-70b-instruct',
    ),
  ];

  static NexoraModelTier tierForId(String id) {
    return modelTiers.firstWhere(
      (t) => t.id == id,
      orElse: () => NexoraModelTier(
        id: id,
        label: id.startsWith('nexora-') ? id : 'Nexora Custom',
        subtitle: 'Custom model configuration',
        upstream: id,
      ),
    );
  }

  static const String defaultBuilderCode = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,sans-serif; background:#05080e; color:#f5f8fd; display:grid; place-items:center; min-height:300px; padding:20px; }
    .card { width:100%; max-width:320px; background:#0f1624; border:1px solid #1f2d45; border-radius:20px; padding:24px; text-align:center; }
    h2 { margin:0 0 6px; font-size:21px; letter-spacing:-0.02em; }
    p { color:#94a3b8; margin:0 0 18px; font-size:15px; }
    .num { font-size:44px; font-weight:800; color:#22d3ee; margin-bottom:18px; }
    button { width:100%; background:#06b6d4; color:#031017; border:0; padding:13px 20px; border-radius:12px; font-size:15px; font-weight:700; cursor:pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Nexora Pulse</h2>
    <p>Interactive live preview</p>
    <div id="num" class="num">0</div>
    <button onclick="c++; document.getElementById('num').textContent=c;">Tap to Count</button>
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
    if (k.length <= 10) return '••••••••';
    return 'nx-••••${k.substring(k.length - 4)}';
  }

  static Future<String> getModelId() async {
    final prefs = await SharedPreferences.getInstance();
    final m = (prefs.getString(_kModel) ?? defaultModelId).trim();
    return m.isEmpty ? defaultModelId : m;
  }

  static Future<void> saveModelId(String modelId) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kModel, modelId.trim().isEmpty ? defaultModelId : modelId.trim());
  }

  static Future<String> getCloudUrl() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = (prefs.getString(_kCloudUrl) ?? '').trim();
    if (saved.isNotEmpty) return saved;
    return envCloudBase.trim().replaceAll(RegExp(r'/+$'), '');
  }

  static Future<void> saveCloudUrl(String url) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kCloudUrl, url.trim().replaceAll(RegExp(r'/+$'), ''));
  }

  static Future<void> clearCloudUrl() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kCloudUrl);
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
        'title': 'Meet Nexora',
        'caption': 'Fast AI chat, live coding, search, and scripts in one sleek studio.',
        'duration': 4,
      },
      {
        'title': 'Create Faster',
        'caption': 'Generate working apps and grounded research answers in seconds.',
        'duration': 5,
      },
    ];
  }

  static Future<void> saveScenes(List<Map<String, dynamic>> scenes) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kScenes, jsonEncode(scenes));
  }

  static Future<Map<String, String>?> getAuthUser() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_kAuthUser);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map) {
        final email = (decoded['email'] ?? '').toString().trim();
        if (email.isEmpty) return null;
        return {
          'email': email,
          'name': (decoded['name'] ?? '').toString(),
          'role': (decoded['role'] ?? 'USER').toString(),
        };
      }
    } catch (_) {}
    return null;
  }

  static Future<void> saveAuthUser({
    required String email,
    required String name,
    String role = 'USER',
  }) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _kAuthUser,
      jsonEncode({
        'email': email.trim().toLowerCase(),
        'name': name.trim(),
        'role': role,
      }),
    );
  }

  static Future<void> clearAuthUser() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kAuthUser);
  }
}
