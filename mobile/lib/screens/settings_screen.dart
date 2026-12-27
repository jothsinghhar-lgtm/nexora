import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/nexora_client.dart';
import '../services/storage.dart';
import '../theme.dart';
import '../widgets/nexora_mark.dart';

class SettingsScreen extends StatefulWidget {
  final String activeModelId;
  final String savedKeyMask;
  final String savedCloudUrl;
  final Map<String, String>? authUser;
  final VoidCallback? onSignOut;
  final Future<void> Function(String modelId, {bool jumpToChat}) onChanged;

  const SettingsScreen({
    super.key,
    required this.activeModelId,
    required this.savedKeyMask,
    required this.savedCloudUrl,
    this.authUser,
    this.onSignOut,
    required this.onChanged,
  });

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final TextEditingController _cloudCtrl = TextEditingController();
  final TextEditingController _keyCtrl = TextEditingController();
  bool _obscure = true;
  bool _busy = false;
  String _status = '';
  bool _statusErr = false;

  @override
  void initState() {
    super.initState();
    _cloudCtrl.text = widget.savedCloudUrl;
  }

  @override
  void dispose() {
    _cloudCtrl.dispose();
    _keyCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveCloud() async {
    final url = _cloudCtrl.text.trim();
    if (url.isEmpty) {
      await NexoraStorage.clearCloudUrl();
      setState(() {
        _status = 'Nexora Cloud endpoint cleared.';
        _statusErr = false;
      });
      await widget.onChanged(widget.activeModelId);
      return;
    }
    setState(() {
      _busy = true;
      _status = 'Testing Nexora Cloud connection…';
      _statusErr = false;
    });
    try {
      final msg = await NexoraClient.testCloudConnection(url);
      await NexoraStorage.saveCloudUrl(url);
      if (!mounted) return;
      setState(() {
        _status = msg;
        _statusErr = false;
      });
      await widget.onChanged(widget.activeModelId, jumpToChat: true);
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

  Future<void> _savePersonalKey() async {
    final key = _keyCtrl.text.trim();
    if (key.isEmpty) {
      setState(() {
        _status = 'Paste your Nexora Access Key first.';
        _statusErr = true;
      });
      return;
    }
    setState(() {
      _busy = true;
      _status = 'Verifying Nexora Access Key…';
      _statusErr = false;
    });
    try {
      final msg = await NexoraClient.verifyPersonalKey(key);
      await NexoraStorage.saveApiKey(key);
      _keyCtrl.clear();
      if (!mounted) return;
      setState(() {
        _status = msg;
        _statusErr = false;
      });
      await widget.onChanged(widget.activeModelId, jumpToChat: true);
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

  Future<void> _clearKey() async {
    await NexoraStorage.clearApiKey();
    _keyCtrl.clear();
    if (!mounted) return;
    setState(() {
      _status = 'Personal Access Key removed from device.';
      _statusErr = false;
    });
    await widget.onChanged(widget.activeModelId);
  }

  @override
  Widget build(BuildContext context) {
    final connected = widget.savedCloudUrl.isNotEmpty || widget.savedKeyMask.isNotEmpty;
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        // Brand Status Hero
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xFF10243A), Color(0xFF0A111D)],
            ),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: NexoraColors.borderStrong),
          ),
          child: Row(
            children: [
              const NexoraLogoMark(size: 50),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Nexora Studio',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      widget.savedCloudUrl.isNotEmpty
                          ? 'Keyless Cloud Mode Active'
                          : (widget.savedKeyMask.isNotEmpty
                              ? 'Connected · ${widget.savedKeyMask}'
                              : 'Ready to link Nexora Cloud'),
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: connected ? NexoraColors.ok : NexoraColors.warn,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: NexoraColors.bg.withValues(alpha: 0.65),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: NexoraColors.border),
                ),
                child: const Text(
                  'v3.0',
                  style: TextStyle(fontSize: 11, fontFamily: 'monospace', color: NexoraColors.textSecondary),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // Account & Admin Management
        if (widget.authUser != null) ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.person_rounded, size: 18, color: NexoraColors.accentBright),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          widget.authUser!['name']?.isNotEmpty == true
                              ? widget.authUser!['name']!
                              : widget.authUser!['email'] ?? 'Account',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: (widget.authUser!['role'] == 'ADMIN'
                                  ? NexoraColors.ok
                                  : NexoraColors.accent)
                              .withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          widget.authUser!['role'] ?? 'USER',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            color: widget.authUser!['role'] == 'ADMIN'
                                ? NexoraColors.ok
                                : NexoraColors.accentBright,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    widget.authUser!['email'] ?? '',
                    style: const TextStyle(fontSize: 12.5, color: NexoraColors.textSecondary),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            final base = widget.savedCloudUrl.isNotEmpty
                                ? widget.savedCloudUrl
                                : 'https://nexora-ai-app.cloud.run';
                            await launchUrl(
                              Uri.parse('$base/settings'),
                              mode: LaunchMode.externalApplication,
                            );
                          },
                          icon: const Icon(Icons.admin_panel_settings_outlined, size: 17),
                          label: const Text('Manage Users'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      OutlinedButton.icon(
                        onPressed: widget.onSignOut,
                        icon: const Icon(Icons.logout_rounded, size: 17),
                        label: const Text('Sign Out'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
        ],

        // Nexora Model Tiers
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Intelligence Tier',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 10),
                ...NexoraStorage.modelTiers.map((tier) {
                  final selected = tier.id == widget.activeModelId;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () async {
                        HapticFeedback.selectionClick();
                        await NexoraStorage.saveModelId(tier.id);
                        await widget.onChanged(tier.id);
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(
                          color: selected
                              ? NexoraColors.accent.withValues(alpha: 0.14)
                              : NexoraColors.bg,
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
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w700,
                                      color: selected ? NexoraColors.accentIce : NexoraColors.textPrimary,
                                    ),
                                  ),
                                  Text(
                                    tier.subtitle,
                                    style: const TextStyle(fontSize: 12, color: NexoraColors.textMuted),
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
        ),
        const SizedBox(height: 14),

        // Keyless Nexora Cloud Endpoint (Recommended for Publishing)
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Nexora Cloud Endpoint',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 5),
                const Text(
                  'Recommended when publishing: your server holds the AI credential privately so app users never enter a key.',
                  style: TextStyle(fontSize: 12.5, color: NexoraColors.textSecondary, height: 1.45),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _cloudCtrl,
                  decoration: const InputDecoration(hintText: 'https://your-nexora-cloud.example.com'),
                ),
                const SizedBox(height: 10),
                ElevatedButton(
                  onPressed: _busy ? null : _saveCloud,
                  child: const Text('Connect Nexora Cloud'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),

        // Optional Personal Access Key (BYOK stored on-device)
        Card(
          child: ExpansionTile(
            title: const Text(
              'Personal Access Key (Optional)',
              style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600),
            ),
            subtitle: const Text(
              'Private on-device testing without a backend',
              style: TextStyle(fontSize: 12, color: NexoraColors.textMuted),
            ),
            childrenPadding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
            children: [
              TextField(
                controller: _keyCtrl,
                obscureText: _obscure,
                autocorrect: false,
                enableSuggestions: false,
                decoration: InputDecoration(
                  labelText: 'Nexora Access Key',
                  suffixIcon: IconButton(
                    icon: Icon(
                      _obscure ? Icons.visibility_rounded : Icons.visibility_off_rounded,
                      color: NexoraColors.textMuted,
                    ),
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      onPressed: _busy ? null : _savePersonalKey,
                      child: const Text('Save Key'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton(
                    onPressed: _busy ? null : _clearKey,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: NexoraColors.danger,
                      side: BorderSide(color: NexoraColors.danger.withValues(alpha: 0.45)),
                    ),
                    child: const Text('Clear'),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (_status.isNotEmpty) ...[
          const SizedBox(height: 12),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: Text(
              _status,
              style: TextStyle(
                fontSize: 13,
                color: _statusErr ? const Color(0xFFFCA5A5) : NexoraColors.ok,
              ),
            ),
          ),
        ],
        const SizedBox(height: 18),
      ],
    );
  }
}
