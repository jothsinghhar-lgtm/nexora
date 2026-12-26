import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import '../services/storage.dart';
import '../theme.dart';
import '../widgets/nexora_mark.dart';

class AuthScreen extends StatefulWidget {
  final VoidCallback onAuthenticated;

  const AuthScreen({super.key, required this.onAuthenticated});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _isRegister = false;
  bool _obscure = true;
  bool _loading = false;
  String? _error;
  bool _showSwitchToLogin = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final name = _nameCtrl.text.trim();
    final email = _emailCtrl.text.trim().toLowerCase();
    final password = _passwordCtrl.text;

    if (email.isEmpty || !email.contains('@')) {
      setState(() => _error = 'Enter a valid email address.');
      return;
    }
    if (_isRegister && name.isEmpty) {
      setState(() => _error = 'Enter your name.');
      return;
    }
    if (password.length < (_isRegister ? 8 : 1)) {
      setState(() => _error = _isRegister
          ? 'Password must be at least 8 characters with letters and numbers.'
          : 'Enter your password.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
      _showSwitchToLogin = false;
    });

    try {
      final base = await NexoraStorage.getCloudUrl();
      if (base.isEmpty) {
        setState(() => _error = 'Nexora Cloud endpoint is not configured.');
        return;
      }

      final path = _isRegister ? '/api/auth/register' : '/api/auth/login';
      final body = _isRegister
          ? {'name': name, 'email': email, 'password': password}
          : {'email': email, 'password': password};

      final res = await http
          .post(
            Uri.parse('$base$path'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(body),
          )
          .timeout(const Duration(seconds: 20));

      Map<String, dynamic> data = {};
      try {
        final decoded = jsonDecode(res.body);
        if (decoded is Map) data = Map<String, dynamic>.from(decoded);
      } catch (_) {}

      if (res.statusCode == 409) {
        HapticFeedback.mediumImpact();
        setState(() {
          _error = (data['error'] ??
                  'An account with this email already exists. Please sign in instead.')
              .toString();
          _showSwitchToLogin = true;
        });
        return;
      }

      if (res.statusCode < 200 || res.statusCode >= 300) {
        HapticFeedback.mediumImpact();
        setState(() {
          _error = (data['error'] ?? 'Authentication failed (${res.statusCode}).').toString();
        });
        return;
      }

      final user = data['user'];
      final savedEmail = user is Map ? (user['email'] ?? email).toString() : email;
      final savedName = user is Map ? (user['name'] ?? name).toString() : name;
      final savedRole = user is Map ? (user['role'] ?? 'USER').toString() : 'USER';

      await NexoraStorage.saveAuthUser(
        email: savedEmail,
        name: savedName,
        role: savedRole,
      );

      HapticFeedback.lightImpact();
      if (mounted) widget.onAuthenticated();
    } catch (_) {
      setState(() => _error = 'Network error. Please check your internet connection.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NexoraColors.bg,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Center(child: NexoraLogoMark(size: 54)),
                  const SizedBox(height: 18),
                  Text(
                    _isRegister ? 'Create your account' : 'Welcome back',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.5,
                      color: NexoraColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _isRegister
                        ? 'Your login is saved on this device.'
                        : 'Sign in with your Nexora email and password.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 14,
                      color: NexoraColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 28),
                  if (_error != null) ...[
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: NexoraColors.danger.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: NexoraColors.danger.withValues(alpha: 0.45)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _error!,
                            style: const TextStyle(fontSize: 13.5, color: Color(0xFFFECACA)),
                          ),
                          if (_showSwitchToLogin)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: GestureDetector(
                                onTap: () => setState(() {
                                  _isRegister = false;
                                  _showSwitchToLogin = false;
                                  _error = null;
                                }),
                                child: const Text(
                                  'Switch to Sign In →',
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white,
                                    decoration: TextDecoration.underline,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                  ],
                  if (_isRegister) ...[
                    TextField(
                      controller: _nameCtrl,
                      textCapitalization: TextCapitalization.words,
                      style: const TextStyle(color: NexoraColors.textPrimary),
                      decoration: const InputDecoration(
                        hintText: 'Full name',
                        prefixIcon: Icon(Icons.person_outline_rounded, size: 20),
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  TextField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    autocorrect: false,
                    style: const TextStyle(color: NexoraColors.textPrimary),
                    decoration: const InputDecoration(
                      hintText: 'Email address',
                      prefixIcon: Icon(Icons.mail_outline_rounded, size: 20),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _passwordCtrl,
                    obscureText: _obscure,
                    onSubmitted: (_) => _submit(),
                    style: const TextStyle(color: NexoraColors.textPrimary),
                    decoration: InputDecoration(
                      hintText: _isRegister ? 'Password (8+ chars)' : 'Password',
                      prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20),
                      suffixIcon: IconButton(
                        onPressed: () => setState(() => _obscure = !_obscure),
                        icon: Icon(
                          _obscure ? Icons.visibility_off_rounded : Icons.visibility_rounded,
                          size: 20,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    height: 48,
                    child: ElevatedButton(
                      onPressed: _loading ? null : _submit,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF0D0D0D),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      child: _loading
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2.2,
                                color: Color(0xFF0D0D0D),
                              ),
                            )
                          : Text(
                              _isRegister ? 'Create Account' : 'Sign In',
                              style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                            ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Center(
                    child: TextButton(
                      onPressed: _loading
                          ? null
                          : () => setState(() {
                                _isRegister = !_isRegister;
                                _error = null;
                                _showSwitchToLogin = false;
                              }),
                      child: Text(
                        _isRegister
                            ? 'Already have an account? Sign in'
                            : "Don't have an account? Create one",
                        style: const TextStyle(color: NexoraColors.textSecondary, fontSize: 14),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
