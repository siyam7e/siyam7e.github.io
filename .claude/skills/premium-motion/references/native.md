# Premium motion: SwiftUI and Android Jetpack Compose

Same six rules, same numbers. SwiftUI code targets iOS 17+, Compose code
targets Compose 1.7+ / Material 3. Prefer the platform's built-in behaviour
where it already does the right thing (noted below).

---

## SwiftUI

### Tokens

```swift
import SwiftUI

enum Motion {
    static let spring = Animation.spring(duration: 0.5, bounce: 0.35)      // overshoot, settle
    static let press = Animation.easeOut(duration: 0.1)
    static let slide = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.2)   // 04
    static let expand = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.35) // 05
    static let draw = Animation.timingCurve(0.65, 0, 0.35, 1, duration: 0.25)   // 06
}
```

Read `@Environment(\.accessibilityReduceMotion) var reduceMotion` and swap
springs for `.easeOut(duration: 0.15)` (or no animation) when it is true.

### 01 Button press: sink, then spring

```swift
struct PressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .animation(configuration.isPressed ? Motion.press : Motion.spring,
                       value: configuration.isPressed)
    }
}
// Button("Continue") { ... }.buttonStyle(PressStyle())
```

### 02 Pull to refresh: resist the pull

`List` and `ScrollView` with `.refreshable { await reload() }` already use the
system rubber band. Use that. Build your own only for a custom header:

```swift
func rubber(_ d: CGFloat, max: CGFloat = 140) -> CGFloat {
    max * (1 - 1 / ((d / max) * 0.55 + 1))   // ~35% of finger travel at first
}
// in a DragGesture: offset = rubber(max(0, value.translation.height))
// on end: withAnimation(Motion.spring) { offset = 0 }
```

### 03 Changing number: roll, don't jump

```swift
Text(total, format: .currency(code: "USD"))
    .monospacedDigit()
    .contentTransition(.numericText(value: Double(total)))
// change it with: withAnimation(Motion.spring) { total = 529 }
```

`.numericText` rolls changed digits. For the exact 100 ms stagger, split the
number into one `Text` per digit, each with
`.contentTransition(.numericText())` and
`.animation(Motion.spring.delay(Double(index) * 0.1), value: digit)`.

### 04 Drag to reorder: lift, then make room

`List { ForEach(items) { ... }.onMove { items.move(fromOffsets: $0, toOffset: $1) } }`
already lifts the row and slides the others. For a custom layout:

```swift
row
    .scaleEffect(isDragging ? 1.05 : 1)
    .shadow(color: .black.opacity(isDragging ? 0.28 : 0), radius: 14, y: 12)
    .zIndex(isDragging ? 1 : 0)
    .animation(Motion.spring, value: isDragging)
// When the order array changes during the drag:
// withAnimation(Motion.slide) { items.move(...) }   // others slide in 200 ms
```

### 05 Card expand: fast, then slow

```swift
@Namespace private var ns
@State private var open = false

Group {
    if open {
        DetailCard().matchedGeometryEffect(id: "lisbon", in: ns)
    } else {
        ThumbCard().matchedGeometryEffect(id: "lisbon", in: ns)
    }
}
.onTapGesture { withAnimation(Motion.expand) { open.toggle() } }   // 350 ms ease-out
```

### 06 Success: draw the win

```swift
struct SuccessCheck: View {
    @State private var circle: CGFloat = 0
    @State private var tick: CGFloat = 0

    var body: some View {
        ZStack {
            Circle()
                .trim(from: 0, to: circle)
                .stroke(.cyan, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                .rotationEffect(.degrees(-90))
            Path { p in
                p.move(to: CGPoint(x: 15, y: 27))
                p.addLine(to: CGPoint(x: 22, y: 34))
                p.addLine(to: CGPoint(x: 37, y: 18))
            }
            .trim(from: 0, to: tick)
            .stroke(.cyan, style: StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round))
        }
        .frame(width: 52, height: 52)
        .onAppear {
            withAnimation(Motion.draw) { circle = 1 }                       // 250 ms
            withAnimation(.timingCurve(0.65, 0, 0.35, 1, duration: 0.22)
                .delay(0.25)) { tick = 1 }                                  // then 220 ms
        }
        .accessibilityLabel("Done")
    }
}
```

---

## Android Jetpack Compose

### Tokens

```kotlin
import androidx.compose.animation.core.*

object Motion {
    val EaseOut = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
    val EaseInOut = CubicBezierEasing(0.65f, 0f, 0.35f, 1f)
    fun <T> springy() = spring<T>(dampingRatio = 0.45f, stiffness = Spring.StiffnessMediumLow)
    fun <T> slide() = tween<T>(200, easing = EaseOut)   // 04
    fun <T> expand() = tween<T>(350, easing = EaseOut)  // 05
}
```

Check reduced motion with
`Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f`
and use `snap()` or a 150 ms tween when it is.

### 01 Button press: sink, then spring

```kotlin
@Composable
fun PressButton(onClick: () -> Unit, content: @Composable RowScope.() -> Unit) {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.95f else 1f,
        animationSpec = if (pressed) tween(100, easing = Motion.EaseOut) else Motion.springy(),
        label = "press"
    )
    Button(
        onClick = onClick,
        interactionSource = source,
        modifier = Modifier.graphicsLayer { scaleX = scale; scaleY = scale },
        content = content
    )
}
```

### 02 Pull to refresh: resist the pull

Material 3 `PullToRefreshBox(isRefreshing, onRefresh) { LazyColumn { ... } }`
already resists the pull. For a custom one, apply the same curve to the
drag distance from a `NestedScrollConnection`:

```kotlin
fun rubber(d: Float, max: Float = 140f): Float = max * (1 - 1 / ((d / max) * 0.55f + 1))
// listOffset = rubber(totalDrag); on release: animate back with Motion.springy()
```

### 03 Changing number: roll, don't jump

```kotlin
@Composable
fun RollingNumber(value: Int, style: TextStyle) {
    val text = value.toString()
    Row {
        text.forEachIndexed { i, ch ->
            AnimatedContent(
                targetState = ch,
                transitionSpec = {
                    val delay = i * 100                                  // 100 ms apart
                    val up = targetState > initialState
                    (slideInVertically(tween(450, delay, Motion.EaseOut)) { if (up) it else -it } +
                        fadeIn(tween(200, delay))) togetherWith
                    (slideOutVertically(tween(450, delay, Motion.EaseOut)) { if (up) -it else it } +
                        fadeOut(tween(200, delay)))
                },
                label = "digit$i"
            ) { c -> Text(c.toString(), style = style.copy(fontFeatureSettings = "tnum")) }
        }
    }
}
```

### 04 Drag to reorder: lift, then make room

```kotlin
LazyColumn {
    items(items, key = { it.id }) { item ->
        val dragging = item.id == draggingId
        val scale by animateFloatAsState(if (dragging) 1.05f else 1f, Motion.springy(), label = "lift")
        Row(
            Modifier
                .animateItem(placementSpec = Motion.slide())    // others slide in 200 ms
                .zIndex(if (dragging) 1f else 0f)
                .graphicsLayer {
                    scaleX = scale; scaleY = scale
                    shadowElevation = if (dragging) 12.dp.toPx() else 0f
                }
        ) { /* row content */ }
    }
}
```

The drag gesture itself is easiest with the `sh.calvin.reorderable` library
(`ReorderableItem { isDragging -> ... }`); feed its `isDragging` into the lift.

### 05 Card expand: fast, then slow

```kotlin
Card(
    Modifier
        .animateContentSize(animationSpec = Motion.expand())   // 350 ms ease-out
        .clickable { open = !open }
) { /* content that grows when open */ }
```

For a thumbnail opening to a detail screen, use `SharedTransitionLayout` with
`Modifier.sharedBounds(...)` and `boundsTransform = { _, _ -> Motion.expand() }`.

### 06 Success: draw the win

```kotlin
@Composable
fun SuccessCheck(color: Color = Color(0xFF38BDF8)) {
    val circle = remember { Animatable(0f) }
    val tick = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        circle.animateTo(1f, tween(250, easing = Motion.EaseInOut))   // circle first
        tick.animateTo(1f, tween(220, easing = Motion.EaseInOut))     // then the tick
    }
    Canvas(Modifier.size(64.dp).semantics { contentDescription = "Done" }) {
        val s = size.minDimension / 52f
        val stroke = Stroke(width = 3 * s, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawArc(color, startAngle = -90f, sweepAngle = 360f * circle.value,
                useCenter = false, topLeft = Offset(2 * s, 2 * s),
                size = Size(48 * s, 48 * s), style = stroke)
        val full = Path().apply {
            moveTo(15 * s, 27 * s); lineTo(22 * s, 34 * s); lineTo(37 * s, 18 * s)
        }
        val measure = PathMeasure().apply { setPath(full, false) }
        val part = Path()
        measure.getSegment(0f, measure.length * tick.value, part, true)
        drawPath(part, color, style = stroke)
    }
}
```
