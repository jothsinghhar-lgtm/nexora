import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'screens/auth_screen.dart';
import 'screens/builder_screen.dart';
import 'screens/chat_screen.dart';
import 'screens/search_screen.dart';
import 'screens/settings_screen.dart';
import 'screens/video_screen.dart';
import 'services/storage.dart';
import 'theme.dart';
import 'widgets/nexora_mark.dart';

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
  int _index = 0; // Always launches straight into Nexora Chat!
  bool _loaded = false;
  Map<String, String>? _authUser;
  String _keyMask = '';
  String _cloudUrl = '';
  String _modelId = NexoraStorage.defaultModelId;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    final authUser = await NexoraStorage.getAuthUser();
    final key = await NexoraStorage.getApiKey();
    final cloud = await NexoraStorage.getCloudUrl();
    final model = await NexoraStorage.getModelId();
    if (!mounted) return;
    setState(() {
      _authUser = authUser;
      _keyMask = NexoraStorage.maskKey(key);
      _cloudUrl = cloud;
      _modelId = model;
      _loaded = true;
    });
  }

  Future<void> _refreshConfig(String modelId, {bool jumpToChat = false}) async {
    final key = await NexoraStorage.getApiKey();
    final cloud = await NexoraStorage.getCloudUrl();
    await NexoraStorage.saveModelId(modelId);
    if (!mounted) return;
    setState(() {
      _keyMask = NexoraStorage.maskKey(key);
      _cloudUrl = cloud;
      _modelId = modelId;
      if (jumpToChat) _index = 0;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!_loaded) {
      return const Scaffold(
        body: Center(child: NexoraLogoMark(size: 56)),
      );
    }

    if (_authUser == null) {
      return AuthScreen(
        onAuthenticated: () async {
          final authUser = await NexoraStorage.getAuthUser();
          if (mounted) setState(() => _authUser = authUser);
        },
      );
    }

    final isConnected = _cloudUrl.isNotEmpty || _keyMask.isNotEmpty;
    final pages = [
      ChatScreen(
        activeModelId: _modelId,
        isConnected: isConnected,
        onModelChanged: (m) => _refreshConfig(m),
        onNavigateTab: (i) => setState(() => _index = i),
      ),
      BuilderScreen(
        activeModelId: _modelId,
        onOpenSettings: () => setState(() => _index = 4),
      ),
      VideoScreen(
        activeModelId: _modelId,
        onOpenSettings: () => setState(() => _index = 4),
      ),
      SearchScreen(
        activeModelId: _modelId,
        onOpenSettings: () => setState(() => _index = 4),
      ),
      SettingsScreen(
        activeModelId: _modelId,
        savedKeyMask: _keyMask,
        savedCloudUrl: _cloudUrl,
        authUser: _authUser,
        onSignOut: () async {
          await NexoraStorage.clearAuthUser();
          if (mounted) {
            setState(() {
              _authUser = null;
              _index = 0;
            });
          }
        },
        onChanged: _refreshConfig,
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 62,
        title: const Row(
          children: [
            NexoraLogoMark(size: 36),
            SizedBox(width: 12),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Nexora',
                  style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, letterSpacing: -0.3),
                ),
                Text(
                  'AI STUDIO',
                  style: TextStyle(
                    fontSize: 10,
                    letterSpacing: 1.4,
                    color: NexoraColors.accentBright,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 14),
            child: InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: () => setState(() => _index = 4),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                decoration: BoxDecoration(
                  color: (isConnected ? NexoraColors.ok : NexoraColors.accent)
                      .withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                    color: (isConnected ? NexoraColors.ok : NexoraColors.accent)
                        .withValues(alpha: 0.35),
                  ),
                ),
                child: Text(
                  isConnected ? 'Online' : 'Nexora AI',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: isConnected ? NexoraColors.ok : NexoraColors.accentIce,
                  ),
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
          onDestinationSelected: (i) {
            HapticFeedback.selectionClick();
            setState(() => _index = i);
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.chat_bubble_outline_rounded), selectedIcon: Icon(Icons.chat_bubble_rounded), label: 'Chat'),
            NavigationDestination(icon: Icon(Icons.code_rounded), label: 'Builder'),
            NavigationDestination(icon: Icon(Icons.movie_outlined), selectedIcon: Icon(Icons.movie_rounded), label: 'Video'),
            NavigationDestination(icon: Icon(Icons.public_rounded), label: 'Search'),
            NavigationDestination(icon: Icon(Icons.tune_rounded), label: 'Settings'),
          ],
        ),
      ),
    );
  }
}
