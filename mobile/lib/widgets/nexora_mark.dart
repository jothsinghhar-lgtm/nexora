import 'package:material_ui/material_ui.dart';
import '../theme.dart';

class NexoraLogoMark extends StatelessWidget {
  final double size;
  const NexoraLogoMark({super.key, this.size = 36});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(size * 0.28),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF102238), Color(0xFF070E18)],
        ),
        border: Border.all(
          color: NexoraColors.accentBright.withValues(alpha: 0.65),
          width: size > 48 ? 1.8 : 1.3,
        ),
        boxShadow: [
          BoxShadow(
            color: NexoraColors.accent.withValues(alpha: 0.22),
            blurRadius: size * 0.45,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: CustomPaint(
        painter: _NexoraMarkPainter(),
      ),
    );
  }
}

class _NexoraMarkPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.105
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0xFFF0FDFF), Color(0xFF22D3EE)],
      ).createShader(Rect.fromLTWH(0, 0, w, h));

    final path = Path()
      ..moveTo(w * 0.30, h * 0.72)
      ..lineTo(w * 0.30, h * 0.28)
      ..lineTo(w * 0.70, h * 0.72)
      ..lineTo(w * 0.70, h * 0.28);
    canvas.drawPath(path, stroke);

    final dotPaint = Paint()..color = NexoraColors.accentIce;
    canvas.drawCircle(Offset(w * 0.70, h * 0.28), w * 0.075, dotPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
