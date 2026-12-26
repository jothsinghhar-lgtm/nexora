import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexora_studio/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('Shows Sign In screen when no saved login exists', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const NexoraApp());
    await tester.pumpAndSettle();
    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
    expect(find.textContaining('OpenRouter'), findsNothing);
    expect(find.textContaining('openrouter'), findsNothing);
  });

  testWidgets('Nexora v3 launches directly into Chat welcome when login is saved', (tester) async {
    SharedPreferences.setMockInitialValues({
      'nexora_auth_user_v1': jsonEncode({
        'email': 'test@nexora.local',
        'name': 'Test User',
        'role': 'USER',
      }),
    });
    await tester.pumpWidget(const NexoraApp());
    await tester.pumpAndSettle();
    expect(find.text('Nexora'), findsOneWidget);
    expect(find.text('What can I help with?'), findsOneWidget);
    expect(find.textContaining('OpenRouter'), findsNothing);
    expect(find.textContaining('openrouter'), findsNothing);
  });
}
