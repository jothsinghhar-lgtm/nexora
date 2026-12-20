import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import '../services/openrouter.dart';
import '../services/storage.dart';
import '../theme.dart';

class VideoScreen extends StatefulWidget {
  final String activeModel;
  final VoidCallback onNeedKey;

  const VideoScreen({
    super.key,
    required this.activeModel,
    required this.onNeedKey,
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
    await NexoraStorage.saveScenes(_scenes);
    if (!mounted) return;
    setState(() {
      _status = 'Saved ${_scenes.length} scene(s) on device.';
      _statusErr = false;
    });
  }

  void _addScene() {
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

    final apiKey = await NexoraStorage.getApiKey();
    if (apiKey.isEmpty) {
      widget.onNeedKey();
      return;
    }

    setState(() {
      _generating = true;
      _status = 'Drafting storyboard with ${widget.activeModel}…';
      _statusErr = false;
    });

    try {
      final raw = await OpenRouterClient.completeOnce(
        apiKey: apiKey,
        model: widget.activeModel,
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
        throw Exception('Model did not return a JSON scene list.');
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
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'AI Video Storyboard Studio',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Generate multi-scene scripts and narration via OpenRouter. Real FFmpeg + espeak-ng MP4 encoding runs on the optional self-hosted Nexora server.',
                  style: TextStyle(fontSize: 13.5, color: NexoraColors.textSecondary, height: 1.45),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _topic,
                        decoration: const InputDecoration(hintText: 'Video topic…'),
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
                          : const Text('Script'),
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
                const SizedBox(height: 14),
                ..._scenes.asMap().entries.map((entry) {
                  final i = entry.key;
                  final sc = entry.value;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: NexoraColors.bg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: NexoraColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'SCENE ${i + 1}',
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: NexoraColors.accentBright,
                              ),
                            ),
                            if (_scenes.length > 1)
                              InkWell(
                                onTap: () => setState(() => _scenes.removeAt(i)),
                                child: const Text(
                                  'Remove',
                                  style: TextStyle(fontSize: 12, color: NexoraColors.danger),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        TextFormField(
                          key: ValueKey('title_${i}_${sc['title']}'),
                          initialValue: (sc['title'] ?? '').toString(),
                          onChanged: (v) => _scenes[i]['title'] = v,
                          decoration: const InputDecoration(hintText: 'Scene title'),
                        ),
                        const SizedBox(height: 8),
                        TextFormField(
                          key: ValueKey('cap_${i}_${sc['caption']}'),
                          initialValue: (sc['caption'] ?? '').toString(),
                          onChanged: (v) => _scenes[i]['caption'] = v,
                          maxLines: 2,
                          decoration: const InputDecoration(hintText: 'Caption / narration'),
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
                    const SizedBox(width: 8),
                    ElevatedButton(onPressed: _save, child: const Text('Save')),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
