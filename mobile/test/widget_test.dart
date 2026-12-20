import 'package:flutter_test/flutter_test.dart';
import 'package:nexora_studio/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('Nexora app boots cleanly into setup screen', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const NexoraApp());
    await tester.pumpAndSettle();
    expect(find.text('Nexora'), findsOneWidget);
    expect(find.text('OpenRouter API Key'), findsOneWidget);
  });
}
