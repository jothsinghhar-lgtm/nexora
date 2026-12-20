import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/openrouter.dart';
import '../services/storage.dart';
import '../theme.dart';

class KeyScreen extends StatefulWidget {
  final String activeModel;
  final String savedKeyMask;
  final Future<void> Function(String model) onSaved;

  const KeyScreen({
    super.key,
    required this.activeModel,
    required this.savedKeyMask,
    required this.onSaved,
  });

  @override
  State<KeyScreen> createState() => _KeyScreenState();
}

class _KeyScreenState extends State<KeyScreen> {
  final TextEditingController _keyCtrl = TextEditingController();
  final TextEditingController _customModelCtrl = TextEditingController();
  final TextEditingController _serverCtrl = TextEditingController();
  List<String> _models = List<String>.from(NexoraStorage.presetModels);
  String _selectedModel = NexoraStorage.defaultModel;
  bool _obscure = true;
  bool _busy = false;
  String _status = '';
  bool _statusErr = false;

  @override
  void initState() {
    super.initState();
    _selectedModel = widget.activeModel;
    _customModelCtrl.text = widget.activeModel;
    if (!_models.contains(_selectedModel)) {
      _models.insert(0, _selectedModel);
    }
    _loadServer();
  }

  @override
  void dispose() {
    _keyCtrl.dispose();
    _customModelCtrl.dispose();
    _serverCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadServer() async {
    final s = await NexoraStorage.getServerUrl();
    if (mounted) _serverCtrl.text = s;
  }

  String _resolvedModel() {
    final c = _customModelCtrl.text.trim();
    return c.isNotEmpty ? c : _selectedModel;
  }

  Future<void> _save() async {
    final key = _keyCtrl.text.trim();
    final existing = await NexoraStorage.getApiKey();
    if (key.isEmpty && existing.isEmpty) {
      setState(() {
        _status = 'Paste your OpenRouter API key first.';
        _statusErr = true;
      });
      return;
    }
    if (key.isNotEmpty) {
      await NexoraStorage.saveApiKey(key);
      _keyCtrl.clear();
    }
    final model = _resolvedModel();
    await NexoraStorage.saveModel(model);
    if (!mounted) return;
    setState(() {
      _status = 'Saved securely on device · Model: $model';
      _statusErr = false;
    });
    await widget.onSaved(model);
  }

  Future<void> _verify() async {
    setState(() {
      _busy = true;
      _status = 'Checking key with OpenRouter…';
      _statusErr = false;
    });
    try {
      final candidate = _keyCtrl.text.trim();
      final key = candidate.isNotEmpty ? candidate : await NexoraStorage.getApiKey();
      final msg = await OpenRouterClient.verifyKey(key);
      if (candidate.isNotEmpty) {
        await NexoraStorage.saveApiKey(candidate);
        _keyCtrl.clear();
        await NexoraStorage.saveModel(_resolvedModel());
        await widget.onSaved(_resolvedModel());
      }
      if (!mounted) return;
      setState(() {
        _status = msg;
        _statusErr = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _status = e.toString().replaceFirst('Exception: ', '');
        _statusErr = true;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _fetchModels() async {
    setState(() {
      _busy = true;
      _status = 'Loading OpenRouter model catalog…';
      _statusErr = false;
    });
    try {
      final candidate = _keyCtrl.text.trim();
      final key = candidate.isNotEmpty ? candidate : await NexoraStorage.getApiKey();
      final list = await OpenRouterClient.listModels(key);
      if (!mounted) return;
      setState(() {
        _models = list;
        if (!_models.contains(_selectedModel)) {
          _selectedModel = _models.first;
        }
        _status = 'Loaded ${list.length} OpenRouter models.';
        _statusErr = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _status = e.toString().replaceFirst('Exception: ', '');
        _statusErr = true;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _clear() async {
    await NexoraStorage.clearApiKey();
    _keyCtrl.clear();
    if (!mounted) return;
    setState(() {
      _status = 'Saved API key removed from device.';
      _statusErr = false;
    });
    await widget.onSaved(_resolvedModel());
  }

  Future<void> _openServer() async {
    final raw = _serverCtrl.text.trim();
    final uri = Uri.tryParse(raw);
    if (uri == null || (uri.scheme != 'http' && uri.scheme != 'https')) {
      setState(() {
        _status = 'Enter a valid http:// or https:// Nexora server URL.';
        _statusErr = true;
      });
      return;
    }
    await NexoraStorage.saveServerUrl(raw);
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'OpenRouter API Key',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Enter your OpenRouter API key once. It stays privately in Android SharedPreferences on this device — Nexora opens straight to Chat afterwards.',
                  style: TextStyle(fontSize: 13.5, color: NexoraColors.textSecondary, height: 1.48),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: widget.savedKeyMask.isNotEmpty
                        ? NexoraColors.ok.withValues(alpha: 0.12)
                        : NexoraColors.warn.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    widget.savedKeyMask.isNotEmpty
                        ? 'Saved key: ${widget.savedKeyMask}'
                        : 'No API key saved yet.',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: widget.savedKeyMask.isNotEmpty ? NexoraColors.ok : NexoraColors.warn,
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _keyCtrl,
                  obscureText: _obscure,
                  autocorrect: false,
                  enableSuggestions: false,
                  decoration: InputDecoration(
                    labelText: 'API Key (sk-or-v1-...)',
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscure ? Icons.visibility_rounded : Icons.visibility_off_rounded,
                        color: NexoraColors.textMuted,
                      ),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  initialValue: _models.contains(_selectedModel) ? _selectedModel : _models.first,
                  isExpanded: true,
                  dropdownColor: NexoraColors.elevated,
                  decoration: const InputDecoration(labelText: 'Model Preset'),
                  items: _models
                      .map((m) => DropdownMenuItem(
                            value: m,
                            child: Text(m, overflow: TextOverflow.ellipsis),
                          ))
                      .toList(),
                  onChanged: (val) {
                    if (val != null) {
                      setState(() {
                        _selectedModel = val;
                        _customModelCtrl.text = val;
                      });
                    }
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _customModelCtrl,
                  decoration: const InputDecoration(labelText: 'Custom Model ID (override)'),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton(
                        onPressed: _busy ? null : _save,
                        child: const Text('Save & Start'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    OutlinedButton(
                      onPressed: _busy ? null : _verify,
                      child: const Text('Test Key'),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _busy ? null : _fetchModels,
                        child: const Text('Fetch Models'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    OutlinedButton(
                      onPressed: _busy ? null : _clear,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: NexoraColors.danger,
                        side: BorderSide(color: NexoraColors.danger.withValues(alpha: 0.4)),
                      ),
                      child: const Text('Clear Key'),
                    ),
                  ],
                ),
                if (_status.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(
                    _status,
                    style: TextStyle(
                      fontSize: 13,
                      color: _statusErr ? const Color(0xFFFCA5A5) : NexoraColors.ok,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: ExpansionTile(
            title: const Text(
              'Advanced: Self-Hosted Nexora Server (optional)',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
            ),
            childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            children: [
              const Text(
                'Only needed if you run the full Docker/Next.js Nexora server for SQLite PDF RAG, multi-user login, and FFmpeg + espeak-ng MP4 rendering.',
                style: TextStyle(fontSize: 12.5, color: NexoraColors.textSecondary, height: 1.45),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _serverCtrl,
                decoration: const InputDecoration(hintText: 'http://192.168.1.50:3000'),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: _openServer,
                  child: const Text('Open Self-Hosted Server'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
