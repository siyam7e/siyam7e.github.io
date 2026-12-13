# Premium motion: SwiftUI and Android Jetpack Compose

Rules 01-18, same numbers as SKILL.md. SwiftUI code targets iOS 17+, Compose code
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

### 07 Add to cart: show where it went

```swift
// Inside a ZStack that covers the product and the cart icon.
// start / end are the centres of the product image and the cart icon
// (read them with GeometryReader or .onGeometryChange).
struct FlyingDot: View {
    let start: CGPoint, end: CGPoint
    @State private var t: CGFloat = 0
    var body: some View {
        Circle().fill(.yellow).frame(width: 40, height: 40)
            .scaleEffect(1 - 0.7 * t)
            .modifier(ArcEffect(start: start, end: end, t: t))
            .onAppear { withAnimation(.timingCurve(0.65, 0, 0.35, 1, duration: 0.5)) { t = 1 } } // 500 ms
    }
}
struct ArcEffect: GeometryEffect {
    let start: CGPoint, end: CGPoint
    var t: CGFloat
    var animatableData: CGFloat { get { t } set { t = newValue } }
    func effectValue(size: CGSize) -> ProjectionTransform {
        let lift = min(start.y, end.y) - 80                // arc top, 80 pt above the higher end
        let x = start.x + (end.x - start.x) * t
        let y = (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * lift + t * t * end.y // quadratic curve
        return ProjectionTransform(CGAffineTransform(translationX: x - size.width / 2, y: y - size.height / 2))
    }
}
// When it lands (after 0.5 s): remove the dot, count += 1, and pulse the cart:
// Image(systemName: "cart").symbolEffect(.bounce, value: count)
```

### 08 Submit: morph, don't swap

```swift
enum SubmitState { case idle, loading, done }

struct MorphButton: View {
    @State private var state = SubmitState.idle
    let action: () async throws -> Void
    var body: some View {
        ZStack {
            Capsule().fill(.blue)
                .frame(width: state == .idle ? 260 : 64, height: 64)   // 260 -> 64 pt
            switch state {
            case .idle: Text("Send").foregroundStyle(.white).transition(.opacity)
            case .loading: ProgressView().tint(.white).transition(.opacity)
            case .done: Image(systemName: "checkmark").foregroundStyle(.white).transition(.scale)
            }
        }
        .frame(width: 260)                                             // fixed slot
        .animation(.timingCurve(0.65, 0, 0.35, 1, duration: 0.27), value: state) // 270 ms
        .onTapGesture {
            guard state == .idle else { return }
            state = .loading
            Task {
                do { try await action(); state = .done } catch { state = .idle }
            }
        }
        .accessibilityAddTraits(.isButton)
    }
}
```

### 09 List load: cascade, don't dump

```swift
ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
    Row(item)
        .opacity(shown ? 1 : 0)
        .offset(y: shown ? 0 : 12)
        .animation(.easeOut(duration: 0.26).delay(Double(min(i, 7)) * 0.07), value: shown) // 70 ms apart
}
.onAppear { shown = true }
```

### 10 Swipe away: follow, then fling

```swift
struct SwipeCard<Content: View>: View {
    let width: CGFloat = 300
    var onDismiss: (CGFloat) -> Void
    @ViewBuilder var content: Content
    @State private var dx: CGFloat = 0

    var body: some View {
        content
            .offset(x: dx)
            .rotationEffect(.degrees(Double(max(-1, min(1, dx / width))) * 12), // tilt up to 12°
                            anchor: UnitPoint(x: 0.5, y: 1.2))
            .gesture(DragGesture()
                .onChanged { dx = $0.translation.width }                          // follow 1:1
                .onEnded { v in
                    let speed = v.predictedEndTranslation.width - v.translation.width
                    if abs(dx) > width * 0.38 || abs(speed) > 150 {
                        let dir: CGFloat = (dx + speed) >= 0 ? 1 : -1
                        withAnimation(.timingCurve(0.5, 0, 0.75, 0, duration: 0.3)) { dx = dir * 1000 } // fling
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { onDismiss(dir) }
                    } else {
                        withAnimation(Motion.spring) { dx = 0 }                   // spring back
                    }
                })
    }
}
```

### 11 Card flip: flip with depth

```swift
// An Animatable view receives every in-between angle, so the face swaps
// exactly at 90° and the lift follows the rotation.
struct FlipFaces<Front: View, Back: View>: View, Animatable {
    var angle: Double
    var animatableData: Double { get { angle } set { angle = newValue } }
    let front: Front, back: Back

    var body: some View {
        let a = angle.truncatingRemainder(dividingBy: 360)
        let showBack = a >= 90 && a < 270
        ZStack {
            if showBack { back.rotation3DEffect(.degrees(180), axis: (0, 1, 0)) } else { front }
        }
        .rotation3DEffect(.degrees(angle), axis: (0, 1, 0), perspective: 0.6)
        .scaleEffect(1 + 0.08 * abs(sin(angle * .pi / 180)))     // lifts 8% mid-flip
    }
}

struct FlipCard: View {
    @State private var angle: Double = 0
    var body: some View {
        FlipFaces(angle: angle, front: Text("Hello"), back: Text("Hola"))
            .onTapGesture {
                withAnimation(.timingCurve(0.65, 0, 0.35, 1, duration: 0.6)) { angle += 180 }
            }
    }
}
```

### 12 Notification: swing, then settle

```swift
Image(systemName: "bell.fill")
    .keyframeAnimator(initialValue: 0.0, trigger: count) { view, angle in
        view.rotationEffect(.degrees(angle), anchor: .top)           // swing from the top
    } keyframes: { _ in
        KeyframeTrack {                                               // ±24°, settles in 760 ms
            CubicKeyframe(24, duration: 0.09)
            CubicKeyframe(-15, duration: 0.15)
            CubicKeyframe(9, duration: 0.15)
            CubicKeyframe(-5, duration: 0.14)
            CubicKeyframe(2, duration: 0.12)
            CubicKeyframe(0, duration: 0.11)
        }
    }
// iOS 17 also has .symbolEffect(.bounce) / iOS 18 .symbolEffect(.wiggle) for SF Symbols.
```

### 13 Toggle: a spring, not a slide

`Toggle` already uses the system spring. For a custom switch:

```swift
struct SpringSwitch: View {
    @Binding var isOn: Bool
    @State private var stretch: CGFloat = 1
    var body: some View {
        Capsule().fill(isOn ? Color.cyan : Color.gray.opacity(0.4))
            .frame(width: 52, height: 32)
            .overlay(alignment: isOn ? .trailing : .leading) {
                Capsule().fill(.white).frame(width: 26 * stretch, height: 26).padding(3)
            }
            .onTapGesture {
                withAnimation(.spring(duration: 0.4, bounce: 0.35)) { isOn.toggle() }
                withAnimation(.easeOut(duration: 0.14)) { stretch = 1.35 }      // stretch while moving
                withAnimation(.spring(duration: 0.3, bounce: 0.3).delay(0.14)) { stretch = 1 }
            }
            .accessibilityRepresentation { Toggle("", isOn: $isOn) }
    }
}
```

### 14 Like button: pop and burst

```swift
Image(systemName: liked ? "heart.fill" : "heart")
    .foregroundStyle(liked ? .pink : .secondary)
    .symbolEffect(.bounce, value: liked)                 // pop
    .overlay {                                           // burst: ring + 8 dots
        if liked {
            ZStack {
                Circle().stroke(.pink, lineWidth: 2)
                    .keyframeAnimator(initialValue: 0.0, trigger: liked) { v, t in
                        v.scaleEffect(0.4 + 1.4 * t).opacity(1 - t)
                    } keyframes: { _ in LinearKeyframe(1, duration: 0.5) }
                ForEach(0..<8) { i in
                    Circle().fill(.pink).frame(width: 6, height: 6)
                        .keyframeAnimator(initialValue: 0.0, trigger: liked) { v, t in
                            let a = Double(i) / 8 * 2 * .pi
                            v.offset(x: cos(a) * 28 * t, y: sin(a) * 28 * t)
                             .scaleEffect(1 - 0.7 * t).opacity(1 - t)
                        } keyframes: { _ in CubicKeyframe(1, duration: 0.55) }
                }
            }
            .allowsHitTesting(false)
        }
    }
```

### 15 Menu: grow from the button

`Menu { ... } label: { ... }` and `.contextMenu` already grow from their
source. For a custom popover:

```swift
ZStack(alignment: .bottomTrailing) {
    if open {
        MenuCard()
            .transition(.scale(scale: 0.85, anchor: .bottomTrailing).combined(with: .opacity))
            .padding(.bottom, 64)
    }
    Button { withAnimation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.2)) { open.toggle() } } label: {
        Image(systemName: "plus").rotationEffect(.degrees(open ? 45 : 0))
    }
}
```

### 16 Wrong password: shake means no

```swift
struct Shake: GeometryEffect {
    var attempts: CGFloat
    var animatableData: CGFloat { get { attempts } set { attempts = newValue } }
    func effectValue(size: CGSize) -> ProjectionTransform {
        let p = attempts - attempts.rounded(.down)              // 0..1 within one shake
        let x = 8 * sin(p * .pi * 6) * (1 - p)                  // decaying "no"
        return ProjectionTransform(CGAffineTransform(translationX: x, y: 0))
    }
}

SecureField("Password", text: $password)
    .overlay(RoundedRectangle(cornerRadius: 8).stroke(error == nil ? .clear : .red))
    .modifier(Shake(attempts: CGFloat(failedAttempts)))
    .animation(.linear(duration: 0.4), value: failedAttempts)
// on failure: failedAttempts += 1; error = "Wrong password"
// and post an accessibility announcement:
// AccessibilityNotification.Announcement("Wrong password").post()
```

### 17 Tab bar: the pill slides

```swift
@Namespace private var pill
HStack {
    ForEach(tabs, id: \.self) { tab in
        Button { withAnimation(.spring(duration: 0.3, bounce: 0.2)) { selected = tab } } label: {
            Image(systemName: tab.icon).padding(10)
                .background {
                    if selected == tab {
                        Capsule().fill(.cyan).matchedGeometryEffect(id: "pill", in: pill)  // one shared pill
                    }
                }
        }
    }
}
```

### 18 Delete a row: close the gap smoothly

`List` + `.onDelete` / `.swipeActions` already slides the row out and closes
the gap. In a custom `VStack`/`LazyVStack`:

```swift
ForEach(rows) { row in
    RowView(row)
        .transition(.asymmetric(insertion: .opacity,
                                removal: .move(edge: .leading).combined(with: .opacity)))
}
// withAnimation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.3)) { rows.remove(at: i) }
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

### 07 Add to cart: show where it went

```kotlin
// In a Box that covers the product and the cart. start/end are the centres
// (from Modifier.onGloballyPositioned { it.boundsInRoot().center }).
@Composable
fun FlyingDot(start: Offset, end: Offset, onLanded: () -> Unit) {
    val t = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        t.animateTo(1f, tween(500, easing = Motion.EaseInOut))   // 500 ms
        onLanded()                                               // count += 1, pulse the cart
    }
    val lift = minOf(start.y, end.y) - 80f                       // arc top
    val p = t.value
    val x = start.x + (end.x - start.x) * p
    val y = (1 - p) * (1 - p) * start.y + 2 * (1 - p) * p * lift + p * p * end.y
    Box(
        Modifier
            .offset { IntOffset((x - 20.dp.toPx()).toInt(), (y - 20.dp.toPx()).toInt()) }
            .size(40.dp)
            .graphicsLayer { scaleX = 1 - 0.7f * p; scaleY = scaleX }
            .background(Color(0xFFFFC94D), CircleShape)
    )
}
// Cart pulse: animate a scale 1f -> 1.15f -> 1f with keyframes { durationMillis = 300; 1.15f at 120 }
```

### 08 Submit: morph, don't swap

```kotlin
enum class SubmitState { Idle, Loading, Done }

@Composable
fun MorphButton(state: SubmitState, onClick: () -> Unit) {
    val width by animateDpAsState(
        if (state == SubmitState.Idle) 260.dp else 64.dp,          // 260 -> 64 dp
        tween(270, easing = Motion.EaseInOut), label = "morph"      // 270 ms
    )
    Box(Modifier.width(260.dp), contentAlignment = Alignment.Center) {   // fixed slot
        Surface(
            onClick = onClick, enabled = state == SubmitState.Idle,
            shape = CircleShape, color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.width(width).height(64.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Crossfade(state, label = "content") { s ->
                    when (s) {
                        SubmitState.Idle -> Text("Send")
                        SubmitState.Loading -> CircularProgressIndicator(Modifier.size(28.dp), strokeWidth = 3.dp)
                        SubmitState.Done -> Icon(Icons.Default.Check, contentDescription = "Sent")
                    }
                }
            }
        }
    }
}
```

### 09 List load: cascade, don't dump

```kotlin
itemsIndexed(items, key = { _, it -> it.id }) { i, item ->
    val shown = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        delay(minOf(i, 7) * 70L)                                    // 70 ms apart
        shown.animateTo(1f, tween(260, easing = Motion.EaseOut))
    }
    Row(Modifier.graphicsLayer {
        alpha = shown.value
        translationY = (1 - shown.value) * 12.dp.toPx()
    }) { /* row */ }
}
```

### 10 Swipe away: follow, then fling

```kotlin
@Composable
fun SwipeCard(onDismiss: (Int) -> Unit, content: @Composable () -> Unit) {
    val dx = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()
    var widthPx by remember { mutableFloatStateOf(1f) }
    val tracker = remember { VelocityTracker() }
    Box(
        Modifier
            .onSizeChanged { widthPx = it.width.toFloat() }
            .graphicsLayer {
                translationX = dx.value
                rotationZ = (dx.value / widthPx).coerceIn(-1f, 1f) * 12f      // tilt up to 12°
                transformOrigin = TransformOrigin(0.5f, 1.2f)
            }
            .pointerInput(Unit) {
                detectHorizontalDragGestures(
                    onDragStart = { tracker.resetTracking() },
                    onHorizontalDrag = { change, amount ->
                        tracker.addPosition(change.uptimeMillis, change.position)
                        scope.launch { dx.snapTo(dx.value + amount) }        // follow 1:1
                    },
                    onDragEnd = {
                        val v = tracker.calculateVelocity().x                // px/s
                        scope.launch {
                            if (abs(dx.value) > widthPx * 0.38f || abs(v) > 500f) {
                                val dir = sign(if (dx.value != 0f) dx.value else v)
                                dx.animateTo(dir * widthPx * 3, tween(300, easing = CubicBezierEasing(0.5f, 0f, 0.75f, 0f)))
                                onDismiss(dir.toInt())
                            } else dx.animateTo(0f, Motion.springy())        // spring back
                        }
                    }
                )
            }
    ) { content() }
}
```

### 11 Card flip: flip with depth

```kotlin
@Composable
fun FlipCard(front: @Composable () -> Unit, back: @Composable () -> Unit) {
    var flipped by remember { mutableStateOf(false) }
    val angle by animateFloatAsState(if (flipped) 180f else 0f,
        tween(600, easing = Motion.EaseInOut), label = "flip")
    // lift: 1 at 0° and 180°, 1.08 at 90°
    val lift = 1f + 0.08f * sin(Math.toRadians(angle.toDouble())).toFloat()
    Box(
        Modifier
            .graphicsLayer {
                rotationY = angle
                cameraDistance = 12f * density
                scaleX = lift; scaleY = lift
            }
            .clickable { flipped = !flipped }
    ) {
        if (angle <= 90f) front()
        else Box(Modifier.graphicsLayer { rotationY = 180f }) { back() }
    }
}
```

### 12 Notification: swing, then settle

```kotlin
@Composable
fun Bell(count: Int) {
    val angle = remember { Animatable(0f) }
    LaunchedEffect(count) {
        if (count == 0) return@LaunchedEffect
        angle.animateTo(0f, keyframes {                         // ±24°, settles in 760 ms
            durationMillis = 760
            0f at 0
            24f at 90 using FastOutSlowInEasing
            -15f at 240 using FastOutSlowInEasing
            9f at 395 using FastOutSlowInEasing
            -5f at 530 using FastOutSlowInEasing
            2f at 655 using FastOutSlowInEasing
        })
    }
    Icon(
        Icons.Default.Notifications, contentDescription = "Notifications: $count",
        modifier = Modifier.graphicsLayer {
            rotationZ = angle.value
            transformOrigin = TransformOrigin(0.5f, 0f)          // swing from the top
        }
    )
}
```

### 13 Toggle: a spring, not a slide

Material 3 `Switch` already animates its thumb. For a custom switch:

```kotlin
@Composable
fun SpringSwitch(on: Boolean, onChange: (Boolean) -> Unit) {
    val x by animateDpAsState(if (on) 20.dp else 0.dp, Motion.springy(), label = "x")
    val stretch = remember { Animatable(1f) }
    LaunchedEffect(on) {
        stretch.animateTo(1.35f, tween(140, easing = FastOutSlowInEasing))   // stretch while moving
        stretch.animateTo(1f, Motion.springy())
    }
    Box(
        Modifier.size(52.dp, 32.dp)
            .background(if (on) Color(0xFF38BDF8) else Color(0xFF334155), CircleShape)
            .toggleable(on, role = Role.Switch, onValueChange = onChange)
            .padding(3.dp)
    ) {
        Box(Modifier.offset(x = x).size(26.dp)
            .graphicsLayer { scaleX = stretch.value; transformOrigin = TransformOrigin(if (on) 1f else 0f, 0.5f) }
            .background(Color.White, CircleShape))
    }
}
```

### 14 Like button: pop and burst

```kotlin
@Composable
fun HeartButton(liked: Boolean, onToggle: () -> Unit) {
    val scale = remember { Animatable(1f) }
    val burst = remember { Animatable(1f) }                 // 0..1, 1 = finished
    LaunchedEffect(liked) {
        if (!liked) return@LaunchedEffect                   // no burst on unlike
        launch { scale.snapTo(0.85f); scale.animateTo(1.25f, tween(180)); scale.animateTo(1f, Motion.springy()) }
        launch { burst.snapTo(0f); burst.animateTo(1f, tween(550, easing = Motion.EaseOut)) }
    }
    Box(contentAlignment = Alignment.Center, modifier = Modifier.size(48.dp).drawBehind {
        if (burst.value < 1f) {
            val t = burst.value
            drawCircle(Color(0xFFF43F5E), radius = 16.dp.toPx() * (0.4f + 1.4f * t),
                       alpha = 1 - t, style = Stroke(2.dp.toPx()))
            repeat(8) { i ->
                val a = i / 8f * 2 * PI.toFloat()
                drawCircle(Color(0xFFF43F5E), radius = 3.dp.toPx() * (1 - 0.7f * t), alpha = 1 - t,
                    center = center + Offset(cos(a), sin(a)) * 28.dp.toPx() * t)
            }
        }
    }) {
        IconButton(onClick = onToggle) {
            Icon(if (liked) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                 contentDescription = "Like", tint = if (liked) Color(0xFFF43F5E) else LocalContentColor.current,
                 modifier = Modifier.graphicsLayer { scaleX = scale.value; scaleY = scale.value })
        }
    }
}
```

### 15 Menu: grow from the button

`DropdownMenu` already scales from its anchor. For a custom menu above a FAB:

```kotlin
AnimatedVisibility(
    visible = open,
    enter = scaleIn(tween(200, easing = Motion.EaseOut), initialScale = 0.85f,
                    transformOrigin = TransformOrigin(1f, 1f)) + fadeIn(tween(200)),   // from the button corner
    exit = scaleOut(tween(150), targetScale = 0.85f, transformOrigin = TransformOrigin(1f, 1f)) + fadeOut(tween(150))
) { MenuCard() }
FloatingActionButton(onClick = { open = !open }) {
    Icon(Icons.Default.Add, null, Modifier.rotate(animateFloatAsState(if (open) 45f else 0f, label = "r").value))
}
```

### 16 Wrong password: shake means no

```kotlin
val shake = remember { Animatable(0f) }
LaunchedEffect(failedAttempts) {
    if (failedAttempts == 0) return@LaunchedEffect
    shake.animateTo(0f, keyframes {                          // decaying "no", 400 ms
        durationMillis = 400
        -8f at 60; 8f at 120; -6f at 180; 5f at 240; -3f at 300; 1f at 360
    })
}
OutlinedTextField(
    value = password, onValueChange = { password = it },
    isError = error != null, supportingText = { error?.let { Text(it) } },
    visualTransformation = PasswordVisualTransformation(),
    modifier = Modifier.offset { IntOffset(shake.value.dp.roundToPx(), 0) }
)
```

### 17 Tab bar: the pill slides

```kotlin
// Measure each tab, then animate one pill between them.
val offsets = remember { mutableStateMapOf<Int, Pair<Float, Float>>() }   // x, width in px
val target = offsets[selected] ?: (0f to 0f)
val x by animateFloatAsState(target.first, spring(dampingRatio = 0.75f, stiffness = 500f), label = "x")
val w by animateFloatAsState(target.second, spring(dampingRatio = 0.75f, stiffness = 500f), label = "w")
Box {
    Box(Modifier.offset { IntOffset(x.roundToInt(), 0) }
        .width(with(LocalDensity.current) { w.toDp() }).height(40.dp)
        .background(Color(0xFF38BDF8), CircleShape))
    Row {
        tabs.forEachIndexed { i, tab ->
            Box(Modifier.weight(1f).height(40.dp)
                .onGloballyPositioned { offsets[i] = it.positionInParent().x to it.size.width.toFloat() }
                .clickable { selected = i }, contentAlignment = Alignment.Center) { Icon(tab.icon, tab.label) }
        }
    }
}
```

### 18 Delete a row: close the gap smoothly

```kotlin
LazyColumn {
    items(rows, key = { it.id }) { row ->
        RowItem(row, Modifier.animateItem(
            fadeOutSpec = tween(200),                                  // the row leaves
            placementSpec = tween(250, easing = Motion.EaseOut)        // the rows below slide up
        ))
    }
}
// With SwipeToDismissBox, remove the item in confirmValueChange; animateItem closes the gap.
```
