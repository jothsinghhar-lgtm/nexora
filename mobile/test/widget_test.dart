import 'package:flutter_test/flutter_test.dart';
import 'package:nexora_studio/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('Nexora v3 launches directly into Chat welcome without provider branding', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const NexoraApp());
    await tester.pumpAndSettle();
    expect(find.text('Nexora'), findsOneWidget);
    expect(find.text('What should we build?'), findsOneWidget);
    expect(find.textContaining('OpenRouter'), findsNothing);
    expect(find.textContaining('openrouter'), findsNothing);
  });
}
