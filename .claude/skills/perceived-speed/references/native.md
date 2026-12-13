# Perceived speed: SwiftUI and Android Jetpack Compose

Same six tricks. SwiftUI targets iOS 17+, Compose targets Compose 1.7+ with
coroutines. `api` stands for your own networking layer.

---

## SwiftUI

### 01 Instant like: success first

```swift
@Observable final class PostModel {
    var liked = false
    var likes = 1204
    var error: String?
    private var version = 0

    @MainActor func toggleLike() {
        let before = (liked, likes)
        liked.toggle()
        likes += liked ? 1 : -1                      // success at 0 ms
        version += 1
        let mine = version, wanted = liked
        Task {
            do { try await api.setLike(wanted) }     // then check
            catch {
                guard mine == version else { return } // last tap wins
                (liked, likes) = before               // roll back
                self.error = "Couldn't save your like. Try again."
            }
        }
    }
}
```

### 02 Skeleton screen: grey boxes first

```swift
// Use the real row with placeholder data, redacted into grey boxes.
List {
    if let posts {
        ForEach(posts) { PostRow(post: $0) }
    } else if showSkeleton {
        ForEach(Post.placeholders) { PostRow(post: $0) }
            .redacted(reason: .placeholder)               // same layout, grey boxes
            .phaseAnimator([1.0, 0.5]) { $0.opacity($1) } // gentle pulse
            .accessibilityHidden(true)
    }
}
.task {
    let delay = Task { try? await Task.sleep(for: .milliseconds(250)); showSkeleton = true }
    posts = try? await api.feed()
    delay.cancel()
}
```

### 03 Blurry preview: blurry on purpose

```swift
struct BlurImage: View {
    let url: URL
    let preview: UIImage          // ~1 KB, sent with the post data (or decoded BlurHash)
    let aspect: CGFloat

    var body: some View {
        AsyncImage(url: url, transaction: Transaction(animation: .easeOut(duration: 0.25))) { phase in
            if case .success(let image) = phase {
                image.resizable().scaledToFill().transition(.opacity)
            } else {
                Image(uiImage: preview).resizable().scaledToFill()
                    .blur(radius: 16).scaleEffect(1.1)        // never an empty box
            }
        }
        .aspectRatio(aspect, contentMode: .fit)               // space reserved
        .clipped()
    }
}
```

### 04 Cheating progress bar: save the speed for the end

```swift
func cheat(_ real: Double) -> Double { pow(min(max(real, 0), 1), 1.5) }  // slow start, fast finish

ProgressView(value: cheat(bytesSent / totalBytes))
    .animation(.linear(duration: 0.1), value: bytesSent)
```

For unknown duration, run a `TimelineView(.animation)` that computes
`0.9 * (1 - exp(-3 * t * t))` from the elapsed time `t / expected`, and when
the work ends animate to `1.0` with `.easeIn(duration: 0.3)`.

### 05 Early upload: done before you ask

```swift
@Observable final class Composer {
    var caption = ""
    var status = ""
    private var upload: Task<String, Error>?            // returns the media id

    func picked(_ data: Data) {
        upload?.cancel()
        status = "Uploading..."
        upload = Task {                                  // start now, while they type
            let id = try await api.uploadMedia(data)
            await MainActor.run { self.status = "Uploaded while you typed" }
            return id
        }
    }

    @MainActor func share() async {
        guard let upload else { return }
        status = "Posting..."
        do {
            let id = try await upload.value              // usually already done: 0 s wait
            try await api.post(mediaId: id, caption: caption)
            status = "Posted"
        } catch { status = "Couldn't post. Try again." }
    }
}
```

### 06 Busy search: show the work

```swift
@Observable final class Search {
    var checked = 0
    var best: Offer?

    func run(_ sources: [Source]) async {
        await withTaskGroup(of: Offer?.self) { group in
            for s in sources { group.addTask { try? await api.check(s) } }
            for await offer in group {
                await MainActor.run {
                    checked += 1                              // real work, counted on screen
                    if let offer, offer.price < (best?.price ?? .infinity) { best = offer }
                }
            }
        }
    }
}
// Text("\(search.checked) sites").contentTransition(.numericText())
```

---

## Android Jetpack Compose

### 01 Instant like: success first

```kotlin
class PostViewModel(private val api: Api) : ViewModel() {
    var liked by mutableStateOf(false); private set
    var likes by mutableIntStateOf(1204); private set
    val errors = MutableSharedFlow<String>()
    private var job: Job? = null

    fun toggleLike() {
        val before = liked to likes
        liked = !liked
        likes += if (liked) 1 else -1                 // success at 0 ms
        val wanted = liked
        job?.cancel()                                 // last tap wins
        job = viewModelScope.launch {
            try { api.setLike(wanted) }               // then check
            catch (e: CancellationException) { throw e }
            catch (e: Exception) {
                liked = before.first; likes = before.second   // roll back
                errors.emit("Couldn't save your like. Try again.")
            }
        }
    }
}
```

### 02 Skeleton screen: grey boxes first

```kotlin
@Composable
fun SkeletonBox(modifier: Modifier) {
    val alpha by rememberInfiniteTransition(label = "sk").animateFloat(
        1f, 0.5f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "pulse")
    Box(modifier.graphicsLayer { this.alpha = alpha }
        .background(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.1f), RoundedCornerShape(8.dp)))
}

// Show it only after 250 ms of loading:
var showSkeleton by remember { mutableStateOf(false) }
LaunchedEffect(posts == null) { if (posts == null) { delay(250); showSkeleton = true } }
// posts == null && showSkeleton -> repeat(3) { PostSkeleton() }  (same sizes as PostRow)
```

### 03 Blurry preview: blurry on purpose

```kotlin
// Coil 3: tiny preview first, full image cross-fades in.
AsyncImage(
    model = ImageRequest.Builder(LocalContext.current)
        .data(post.imageUrl)                                   // 240 KB
        .placeholderMemoryCacheKey(post.previewKey)            // or:
        .placeholder(BitmapPainter(post.previewBitmap.asImageBitmap()))  // ~1 KB, blurred
        .crossfade(250)
        .build(),
    contentDescription = post.alt,
    contentScale = ContentScale.Crop,
    modifier = Modifier.fillMaxWidth().aspectRatio(post.aspect)          // space reserved
)
```

Blur the preview bitmap once when decoding (it is tiny, so a simple box blur
or upscaling with bilinear filtering is enough), or use `Modifier.blur(16.dp)`
on a separate preview `Image` under the `AsyncImage` (API 31+).

### 04 Cheating progress bar: save the speed for the end

```kotlin
fun cheat(real: Float) = real.coerceIn(0f, 1f).pow(1.5f)   // slow start, fast finish

LinearProgressIndicator(progress = { cheat(sent / total) })
```

Unknown duration: in a `LaunchedEffect`, loop with `withFrameMillis` setting
`shown = max(shown, 0.9f * (1 - exp(-3 * t * t)))`, and when the work ends
`animate(shown, 1f, animationSpec = tween(300))`.

### 05 Early upload: done before you ask

```kotlin
class ComposerViewModel(private val api: Api) : ViewModel() {
    var status by mutableStateOf(""); private set
    private var upload: Deferred<String>? = null           // media id

    fun picked(uri: Uri) {
        upload?.cancel()
        status = "Uploading..."
        upload = viewModelScope.async {                     // start now, while they type
            api.uploadMedia(uri).also { status = "Uploaded while you typed" }
        }
    }

    fun share(caption: String) = viewModelScope.launch {
        val pending = upload ?: return@launch
        status = "Posting..."
        status = try {
            api.post(pending.await(), caption)              // usually already done
            "Posted"
        } catch (e: Exception) { "Couldn't post. Try again." }
    }

    override fun onCleared() { upload?.cancel() }           // left without sharing
}
```

### 06 Busy search: show the work

```kotlin
var checked by mutableIntStateOf(0)
var best by mutableStateOf<Offer?>(null)

suspend fun search(sources: List<Source>) = coroutineScope {
    val gate = Semaphore(6)
    sources.map { s ->
        launch {
            val offer = gate.withPermit { runCatching { api.check(s) }.getOrNull() }
            checked++                                           // real work, counted on screen
            if (offer != null && (best == null || offer.price < best!!.price)) best = offer
        }
    }.joinAll()
}
// Text("$checked sites")  - pair with AnimatedContent from premium-motion rule 03
```
