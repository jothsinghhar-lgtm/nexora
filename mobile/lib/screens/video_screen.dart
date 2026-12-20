import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import '../services/nexora_client.dart';
import '../services/storage.dart';
import '../theme.dart';

class VideoScreen extends StatefulWidget {
  final String activeModelId;
  final VoidCallback onOpenSettings;

  const VideoScreen({
    super.key,
    required this.activeModelId,
    required this.onOpenSettings,
  });

  @override
  State<VideoScreen> createState() => _VideoScreenState();
}

class _VideoScreenState extends State<VideoScreen> {
  final TextEditingController _topic = TextEditingController();
  List<Map<String, dynamic>> _scenes = [];
  bool _generating = false;
  String _status = '';
  bool _statusErr = false;

  static const _sceneGradients = [
    [Color(0xFF0E293D), Color(0xFF08121E)],
    [Color(0xFF102A33), Color(0xFF09151B)],
    [Color(0xFF122338), Color(0xFF09101C)],
    [Color(0xFF0F2C38), Color(0xFF07131A)],
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _topic.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final loaded = await NexoraStorage.loadScenes();
    if (!mounted) return;
    setState(() => _scenes = loaded);
  }

  Future<void> _save() async {
    HapticFeedback.lightImpact();
    await NexoraStorage.saveScenes(_scenes);
    if (!mounted) return;
    setState(() {
      _status = 'Saved ${_scenes.length} scene(s) locally.';
      _statusErr = false;
    });
  }

  void _addScene() {
    HapticFeedback.selectionClick();
    setState(() {
      _scenes.add({
        'title': 'Scene ${_scenes.length + 1}',
        'caption': '',
        'duration': 4,
      });
    });
  }

  Future<void> _generateScript() async {
    final topic = _topic.text.trim();
    if (topic.isEmpty || _generating) return;

    final cloudUrl = await NexoraStorage.getCloudUrl();
    final apiKey = await NexoraStorage.getApiKey();
    if (cloudUrl.isEmpty && apiKey.isEmpty) {
      widget.onOpenSettings();
      return;
    }

    HapticFeedback.lightImpact();
    setState(() {
      _generating = true;
      _status = 'Generating storyboard with ${NexoraStorage.tierForId(widget.activeModelId).label}…';
      _statusErr = false;
    });

    try {
      final raw = await NexoraClient.completeOnce(
        modelId: widget.activeModelId,
        messages: [
          {
            'role': 'system',
            'content':
                'Return ONLY a valid JSON array of 4 scene objects: [{"title":"...","caption":"...","duration":4}]. No markdown fences or prose.',
          },
          {'role': 'user', 'content': 'Create a 4-scene video storyboard for: $topic'},
        ],
      );
      final arrMatch = RegExp(r'\[[\s\S]*\]').firstMatch(raw);
      final decoded = jsonDecode(arrMatch != null ? arrMatch.group(0)! : raw);
      if (decoded is List && decoded.isNotEmpty) {
        setState(() {
          _scenes = decoded.take(8).toList().asMap().entries.map((entry) {
            final item = entry.value is Map ? entry.value as Map : const {};
            return {
              'title': (item['title'] ?? 'Scene ${entry.key + 1}').toString(),
              'caption': (item['caption'] ?? item['narration'] ?? '').toString(),
              'duration': item['duration'] is num ? item['duration'] : 4,
            };
          }).toList();
        });
        await _save();
      } else {
        throw Exception('Could not generate scenes. Please try again.');
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _status = e.toString().replaceFirst('Exception: ', '');
        _statusErr = true;
      });
    } finally {
      if (mounted) setState(() => _generating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final totalSec = _scenes.fold<num>(
      0,
      (sum, s) => sum + ((s['duration'] is num) ? (s['duration'] as num) : 4),
    );
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Nexora Video Studio',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, letterSpacing: -0.3),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: NexoraColors.accent.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${_scenes.length} scenes · ${totalSec}s',
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: NexoraColors.accentIce,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                const Text(
                  'Generate polished multi-scene scripts and visual storyboards. Export full H.264 MP4 renders when linked to a Nexora server.',
                  style: TextStyle(fontSize: 13.5, color: NexoraColors.textSecondary, height: 1.48),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _topic,
                        onSubmitted: (_) => _generateScript(),
                        decoration: const InputDecoration(hintText: 'Enter your video topic…'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      onPressed: _generating ? null : _generateScript,
                      child: _generating
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2, color: NexoraColors.accentInk),
                            )
                          : const Text('Generate'),
                    ),
                  ],
                ),
                if (_status.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    _status,
                    style: TextStyle(
                      fontSize: 12.5,
                      color: _statusErr ? const Color(0xFFFCA5A5) : NexoraColors.ok,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        ..._scenes.asMap().entries.map((entry) {
          final i = entry.key;
          final sc = entry.value;
          final grad = _sceneGradients[i % _sceneGradients.length];
          final dur = (sc['duration'] is num) ? sc['duration'] : 4;
          return Container(
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color: NexoraColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: NexoraColors.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  height: 76,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: grad),
                    border: const Border(bottom: BorderSide(color: NexoraColors.border)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 38,
                        height: 38,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: NexoraColors.accent.withValues(alpha: 0.18),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: NexoraColors.accentBright.withValues(alpha: 0.45)),
                        ),
                        child: Text(
                          '0${i + 1}',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontWeight: FontWeight.w800,
                            color: NexoraColors.accentIce,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          (sc['title'] ?? 'Scene ${i + 1}').toString(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: NexoraColors.bg.withValues(alpha: 0.6),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text('${dur}s', style: const TextStyle(fontSize: 11.5, fontFamily: 'monospace', color: NexoraColors.textSecondary)),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    children: [
                      TextFormField(
                        key: ValueKey('title_${i}_${sc['title']}'),
                        initialValue: (sc['title'] ?? '').toString(),
                        onChanged: (v) => _scenes[i]['title'] = v,
                        decoration: const InputDecoration(labelText: 'Scene Title'),
                      ),
                      const SizedBox(height: 8),
                      TextFormField(
                        key: ValueKey('cap_${i}_${sc['caption']}'),
                        initialValue: (sc['caption'] ?? '').toString(),
                        onChanged: (v) => _scenes[i]['caption'] = v,
                        maxLines: 2,
                        decoration: const InputDecoration(labelText: 'Caption / Narration'),
                      ),
                      if (_scenes.length > 1)
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton(
                            onPressed: () => setState(() => _scenes.removeAt(i)),
                            child: const Text('Remove scene', style: TextStyle(color: NexoraColors.danger, fontSize: 12.5)),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          );
        }),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _addScene,
                icon: const Icon(Icons.add_rounded, size: 18),
                label: const Text('Add Scene'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ElevatedButton.icon(
                onPressed: _save,
                icon: const Icon(Icons.check_rounded, size: 18),
                label: const Text('Save Storyboard'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
      ],
    );
  }
}
