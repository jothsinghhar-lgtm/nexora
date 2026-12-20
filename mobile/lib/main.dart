import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'screens/builder_screen.dart';
import 'screens/chat_screen.dart';
import 'screens/key_screen.dart';
import 'screens/search_screen.dart';
import 'screens/video_screen.dart';
import 'services/storage.dart';
import 'theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: NexoraColors.sidebar,
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarColor: NexoraColors.sidebar,
    systemNavigationBarIconBrightness: Brightness.light,
  ));
  runApp(const NexoraApp());
}

class NexoraApp extends StatelessWidget {
  const NexoraApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Nexora',
      debugShowCheckedModeBanner: false,
      theme: buildNexoraTheme(),
      home: const NexoraHomeShell(),
    );
  }
}

class NexoraHomeShell extends StatefulWidget {
  const NexoraHomeShell({super.key});

  @override
  State<NexoraHomeShell> createState() => _NexoraHomeShellState();
}

class _NexoraHomeShellState extends State<NexoraHomeShell> {
  int _index = 4; // Defaults to API Key tab until a key is saved once.
  bool _loaded = false;
  String _keyMask = '';
  String _model = NexoraStorage.defaultModel;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    final key = await NexoraStorage.getApiKey();
    final model = await NexoraStorage.getModel();
    if (!mounted) return;
    setState(() {
      _keyMask = NexoraStorage.maskKey(key);
      _model = model;
      _index = key.isNotEmpty ? 0 : 4;
      _loaded = true;
    });
  }

  Future<void> _refreshConfig(String newModel, {bool jumpToChat = false}) async {
    final key = await NexoraStorage.getApiKey();
    if (!mounted) return;
    setState(() {
      _keyMask = NexoraStorage.maskKey(key);
      _model = newModel;
      if (jumpToChat && key.isNotEmpty) _index = 0;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!_loaded) {
      return const Scaffold(
        body: Center(
          child: CircularProgressIndicator(color: NexoraColors.accentBright),
        ),
      );
    }

    final hasKey = _keyMask.isNotEmpty;
    final pages = [
      ChatScreen(
        activeModel: _model,
        hasKey: hasKey,
        onNeedKey: () => setState(() => _index = 4),
      ),
      BuilderScreen(
        activeModel: _model,
        onNeedKey: () => setState(() => _index = 4),
      ),
      VideoScreen(
        activeModel: _model,
        onNeedKey: () => setState(() => _index = 4),
      ),
      SearchScreen(
        activeModel: _model,
        onNeedKey: () => setState(() => _index = 4),
      ),
      KeyScreen(
        activeModel: _model,
        savedKeyMask: _keyMask,
        onSaved: (m) => _refreshConfig(m, jumpToChat: true),
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 62,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: const Color(0xFF0C1522),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: NexoraColors.accent, width: 1.5),
              ),
              child: const Text(
                'N',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: NexoraColors.accentBright,
                ),
              ),
            ),
            const SizedBox(width: 12),
            const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('Nexora', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                Text(
                  'OPENROUTER STUDIO',
                  style: TextStyle(
                    fontSize: 10,
                    letterSpacing: 1.1,
                    color: NexoraColors.textMuted,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 14),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: (hasKey ? NexoraColors.ok : NexoraColors.warn).withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                hasKey ? 'Ready' : 'Setup Needed',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: hasKey ? NexoraColors.ok : NexoraColors.warn,
                ),
              ),
            ),
          ),
        ],
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: NexoraColors.border),
        ),
      ),
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: NexoraColors.border)),
        ),
        child: NavigationBar(
          selectedIndex: _index,
          height: 68,
          onDestinationSelected: (i) => setState(() => _index = i),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.chat_bubble_outline_rounded), selectedIcon: Icon(Icons.chat_bubble_rounded), label: 'Chat'),
            NavigationDestination(icon: Icon(Icons.code_rounded), label: 'Builder'),
            NavigationDestination(icon: Icon(Icons.movie_outlined), selectedIcon: Icon(Icons.movie_rounded), label: 'Video'),
            NavigationDestination(icon: Icon(Icons.public_rounded), label: 'Search'),
            NavigationDestination(icon: Icon(Icons.key_rounded), label: 'API Key'),
          ],
        ),
      ),
    );
  }
}
