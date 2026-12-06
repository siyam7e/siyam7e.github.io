/* UIF English mode ধাপ ৪ (২৭-১১-২০২৬): সার্ভারের বাংলা নোটিফিকেশন/push ও ত্রুটি-বার্তা (srvEn) ইংরেজিতে — অ্যাপ (index.html) ও sw.js দুজনেই এটা ব্যবহার করে।
 * pnEn(text, names) → ইংরেজি লেখা। names = {বাংলা নাম: ইংরেজি নাম}। চেনা বাক্য না মিললে (সদস্যের নিজের লেখা নোটিশ/নিয়ম/ভোট) যেমন ছিল তেমন থাকে। */
(function (G) {
  const MB = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"],
    ME = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    N = "([০-৯0-9]+)", A = "([০-৯0-9,.]+ ৳)", M = "(" + MB.join("|") + "|আগের)";
  const R = [
    // শিরোনাম
    ["^🛠️ সার্ভার আপডেট$", "🛠️ Server update"], ["^⚖️ নতুন জরিমানা$", "⚖️ New fine"], ["^⚖️ " + M + "-এর জরিমানা$", "⚖️ Fines for $1"],
    ["^🗳️ কাল ভোট শেষ$", "🗳️ Voting ends tomorrow"], ["^⚠️ ব্যাকআপ ব্যর্থ$", "⚠️ Backup failed"], ["^🗳️ নতুন ভোট$", "🗳️ New poll"],
    ["^📜 নতুন নিয়ম$", "📜 New rule"], ["^📜 নিয়ম বদলেছে$", "📜 Rule updated"], ["^📣 নতুন নোটিশ$", "📣 New notice"],
    ["^✅ জরিমানা বাতিল$", "✅ Fine cancelled"], ["^💸 নতুন রিকোয়েস্ট$", "💸 New request"], ["^✅ ক্যাশ জমা$", "✅ Cash received"],
    ["^📲 নাম্বার বদলের রিকোয়েস্ট$", "📲 Number change request"], ["^✅ নাম্বার বদল অনুমোদিত$", "✅ Number change approved"],
    ["^❌ নাম্বার বদল প্রত্যাখ্যাত$", "❌ Number change rejected"], ["^✅ টাকা জমা$", "✅ Payment received"], ["^❌ রিকোয়েস্ট মেলেনি$", "❌ Request not matched"],
    ["^(🔴 |⏳ )" + N + "টি রিকোয়েস্ট অপেক্ষায়$", "$1$2 requests waiting"], ["^🏆 লক্ষ্য পূরণ!$", "🏆 Goal reached!"], ["^লক্ষ্যের " + N + "% পূরণ$", "$1% of the goal reached"],
    ["^⏰ গিরবির মেয়াদ$", "⏰ Mortgage term"], ["^🔁 শেয়ার হস্তান্তর$", "🔁 Share transfer"], ["^↩️ হস্তান্তর বাতিল$", "↩️ Transfer cancelled"],
    ["^🏛️ ব্যাংকে জমা$", "🏛️ Bank deposit"], ["^📲 টাকা পাঠানোর নাম্বার বদলেছে$", "📲 Payment number changed"],
    ["^📅 চাঁদার সময় শুরু$", "📅 Contribution time has started"], ["^⏳ ২ দিন বাকি$", "⏳ 2 days left"], ["^⚠️ কাল শেষ দিন$", "⚠️ Tomorrow is the last day"],
    ["^⏰ শেষ সময় ঘনিয়ে এসেছে$", "⏰ The deadline is near"], ["^🚨 আজ শেষ দিন$", "🚨 Today is the last day"], ["^🔔 পরীক্ষা সফল$", "🔔 Test successful"],
    // বার্তা — পুরো বাক্য
    ["^সংস্করণ (.+) চালু হয়েছে — ", "Version $1 is live — "], ["^আগের সংস্করণে ফেরা হয়েছে: ", "Rolled back to the previous version: "],
    [" — শেষ সময়ের মধ্যে পুরো চাঁদা আসেনি$", " — the full contribution did not arrive by the deadline"],
    ["^কোনো নতুন জরিমানা নেই।", "No new fines."], ["(^| )যাচাই বাকি " + N + " জন: ", "$1Awaiting check $2: "], ["^" + N + " জন: ", "Fined $1: "],
    [" — আপনি এখনো ভোট দেননি।$", " — you have not voted yet."], [" \\(শেষ তারিখ ([^)]+)\\)$", " (ends $1)"],
    [" বাতিল — কারণ: ", " cancelled — reason: "],
    ["^(.+) নাম্বার (.+) করতে চান — অনুমতি দিন$", "$1 wants to change the number to $2 — please approve"],
    ["^নাম্বার এখন (.+) — অনুমতি দিয়েছেন ", "The number is now $1 — approved by "], [" অনুমোদন হয়নি — আগের নাম্বারই থাকছে$", " was not approved — the previous number stays"],
    [" — যাচাই করেছেন ", " — verified by "], [" — ক্যাশিয়ার মেলাতে পারেননি। তথ্য দেখে ক্যাশিয়ারের সাথে যোগাযোগ করুন।$", " — the cashier could not match it. Please check the details and contact the cashier."],
    ["^সবচেয়ে পুরোনোটি (.+) ধরে পেন্ডিং। যাচাই করে \"জমা হয়েছে\" বা \"হয়নি\" দিন।(?= |$)", "The oldest has been pending for $1. Please verify and mark \"Received\" or \"Not received\"."],
    ["^" + N + "-এর লক্ষ্য " + A + " পূরণ হয়েছে — সবাইকে অভিনন্দন! ঐক্য • বিনিয়োগ • উন্নয়ন$", "The $1 goal of $2 has been reached — congratulations everyone! Unity • Investment • Development"],
    ["^" + N + "-এর লক্ষ্য " + A + "-এর " + N + "% জমা হয়েছে — আর " + A + " বাকি। চলুন এগিয়ে যাই!$", "$3% of the $1 goal of $2 collected — $4 to go. Let's keep going!"],
    [" জমা হয়েছে — ", " received — "],
    [" — মেয়াদ পেরিয়ে গেছে", " — term expired"], [" — আজ শেষ দিন", " — last day today"], [" — " + N + " দিন বাকি", " — $1 days left"],
    [": " + N + "টি নাম \\(" + M + " থেকে\\)। জমা " + A + " নতুন মালিকের হিসাবে।$", ": $1 share(s) (from $2). Deposit of $3 moves to the new owner."],
    [": " + N + "টি নাম — বাতিল হয়েছে।$", ": $1 share(s) — cancelled."],
    ["^(.+) ব্যাংকে " + A + " জমা দিয়েছেন — রশিদ দেখুন$", "$1 deposited $2 in the bank — see the receipt"],
    ["^নতুন নাম্বার: (.+) — পাঠানোর আগে দেখে নিন$", "New number: $1 — please check before sending"],
    ["^চমৎকার! (.+), এই ফোনে নোটিফিকেশন ঠিকমতো আসছে ✅$", "Great, $1! Notifications are working on this phone ✅"],
    // 9.2: দেরিতে পাঠানো টাকার জরিমানার কারণ ও পেন্ডিং রিমাইন্ডারে আটকে থাকা জরিমানা
    [" এর মধ্যে " + N + "টির যাচাইয়ের অপেক্ষায় জরিমানা আটকে আছে।$", " $1 of them are holding up a fine."],
    ["রিকোয়েস্ট পাঠানো হয়েছে (.+)-এ, শেষ সময় ছিল ", "request sent $1, deadline was "], ["ক্যাশ জমা হয়েছে (.+)-এ, শেষ সময় ছিল ", "cash received $1, deadline was "],
    // 9.4: জরিমানার নতুন কারণ ও স্বয়ংক্রিয় বাতিল
    ["সময়মতো পাঠানো রিকোয়েস্ট যাচাইয়ে মেলেনি \\(হয়নি\\)", "a request sent on time did not match on checking (rejected)"],
    ["সময়মতো পাঠানো রিকোয়েস্ট বাতিল করা হয়েছে", "a request sent on time was cancelled"],
    ["সময়মতো পাঠানো রিকোয়েস্ট পরে \"জমা হয়েছে\" — সদস্যের দোষ ছিল না", "the on-time request was later confirmed — not the member's fault"],
    ["^✅ জরিমানা নিজে থেকে বাতিল$", "✅ Fine cancelled automatically"], ["^⚖️ জরিমানা দেখুন$", "⚖️ Check a fine"],
    ["। জরিমানার টাকা পাঠিয়ে থাকলে ক্যাশিয়ারের সাথে যোগাযোগ করুন।$", ". If you already sent the fine, contact the cashier."],
    [" \\(সৌদি সময়\\)$", " (Saudi time)"], [M + " রাত ১২টা", "$1, midnight"],
    ["রাত (৮|৯|১০|১১):([০-৯]{2})", "$1:$2 pm"], ["(?:রাত|ভোর|সকাল) ([০-৯]+):([০-৯]{2})", "$1:$2 am"], ["(?:দুপুর|বিকেল|সন্ধ্যা) ([০-৯]+):([০-৯]{2})", "$1:$2 pm"],
    // রিমাইন্ডার
    [" — অনুগ্রহ করে ৫ তারিখের মধ্যে পাঠান।", " — please send it by the 5th."], ["। দেরি না করে পাঠিয়ে দিন।", ". Please send it without delay."],
    ["। যত তাড়াতাড়ি সম্ভব পাঠান।", ". Please send it as soon as possible."], ["। শেষ সময় ৫ তারিখ রাত ১২টা \\(আপনার দেশের সময়\\)।", ". Deadline: midnight of the 5th (your local time)."],
    [" সময়মতো না দিলে জরিমানা " + A + "।", " Fine of $1 if not paid on time."], ["আরও " + A + " বাকি", "$1 more due"],
    // টুকরো (payWhat ইত্যাদি)
    [M + " মাসের বিশেষ চাঁদা", "$1 special contribution"], ["অতিরিক্ত চাঁদা", "extra contribution"], [" ও " + M + " মাসের জরিমানা", " and $1 fines"], [M + " মাসের জরিমানা", "$1 fine"],
    [M + " মাসের চাঁদা", "$1 contribution"], 0, [M + " মাসের ", "$1 "], ["^জরিমানা ", "Fine "], ["(^| )জরিমানা ", "$1fine "],
    [N + " ঘণ্টা", "$1 hours"], [N + " দিন", "$1 days"], ["।$", "."], ["।", "."]
  ];
  const GI = R.indexOf(0), RX = R.filter(Boolean).map(function (x) { return [new RegExp(x[0], "g"), x[1]]; });
  const BN = /[ঀ-৿]/;
  function pnEn(s, names) {
    s = String(s == null ? "" : s); if (!BN.test(s)) return s;
    let w = s, stop = false; RX.forEach(function (r, i) { if (i === GI && w === s) stop = true; if (!stop) w = w.replace(r[0], r[1]); });
    if (w === s) return s;   // চেনা কিছু নেই — সদস্যের নিজের লেখা
    w = w.replace(/আগের/g, "earlier");
    MB.forEach(function (m, i) { w = w.split(m).join(ME[i]); });
    w = w.replace(/[০-৯]/g, function (c) { return "০১২৩৪৫৬৭৮৯".indexOf(c); }).replace(/([\d,]+(?:\.\d+)?) ৳/g, "৳ $1");
    w = w.replace(/^[a-z]/, function (c) { return c.toUpperCase(); });
    if (names) Object.keys(names).sort(function (a, b) { return b.length - a.length; }).forEach(function (b) { if (names[b] && w.indexOf(b) >= 0) w = w.split(b).join(names[b]); });
    return w;
  }
  G.pnEn = pnEn;
  const E = {"Firebase config অসম্পূর্ণ (apiKey, projectId, senderId, appId)":"Firebase config is incomplete (apiKey, projectId, senderId, appId)","GitHub-এ এই সংস্করণের ফাইল পাওয়া যায়নি":"This version's file was not found on GitHub","Service account ও config একই প্রজেক্টের নয়":"The service account and config are not from the same project","Service account ফাইল অসম্পূর্ণ":"The service account file is incomplete","Service account ফাইলটি দিন":"Please provide the service account file","Service account ফাইলটি সঠিক নয়":"The service account file is not valid","Service account-এর private key কাজ করছে না":"The service account's private key is not working","Web Push key (VAPID) সঠিক নয়":"The Web Push key (VAPID) is not valid","WhatsApp নাম্বারে দেশের কোড দিন (+966…)":"Add the country code to the WhatsApp number (+966…)","অজানা কাজ":"Unknown action","অপশন সঠিক নয়":"Invalid option","অবস্থা সঠিক নয়":"Invalid status","অ্যাডমিনকে ক্যাশিয়ার করা যাবে না":"An admin cannot be made cashier","অ্যাডমিনকে বন্ধ করা যাবে না":"An admin cannot be disabled","অ্যাডমিনকে স্থগিত করা যাবে না":"An admin cannot be suspended","আগে সদস্য তালিকায় নামটি যোগ করুন":"First add the name to the member list","আগে সব পেন্ডিং টাকার রিকোয়েস্ট যাচাই করুন":"First verify all pending payment requests","আগে সবশেষ হস্তান্তর বাতিল করুন":"First cancel the latest transfer","আগেই ফেরত চিহ্নিত":"Already marked as returned","আগেই বাতিল করা হয়েছে":"Already cancelled","আগের রিকোয়েস্ট এখনো অনুমতির অপেক্ষায়":"The previous request is still awaiting approval","আপনি আগেই ভোট দিয়েছেন":"You have already voted","ইউজারনেম: ইংরেজি ছোট অক্ষর/সংখ্যা, ৩–২০টি":"Username: lowercase English letters/numbers, 3–20 characters","এই ইউজারনেম আগেই আছে":"This username already exists","এই ছবি আগেই ব্যবহার হয়েছে — নতুন ছবি দিন":"This photo has already been used — please upload a new one","এই জমা আগেই বাতিল হয়েছে":"This payment has already been cancelled","এই জমা আগেই যাচাই হয়েছে":"This payment has already been verified","এই ডিভাইস আগেই বের হয়ে গেছে, রিফ্রেশ করুন":"This device has already been logged out, please refresh","এই নামে সদস্য আগেই আছে":"A member with this name already exists","এই ভোট বন্ধ হয়ে গেছে":"This poll is closed","এই রশিদের ছবি ১২ মাস পর মুছে ফেলা হয়েছে":"This receipt photo was deleted after 12 months","এই রিকোয়েস্টের কোনো রশিদ পাওয়া যায়নি":"No receipt was found for this request","এই সংস্করণ এখনই চালু আছে":"This version is already live","এই সদস্য স্থগিত নেই":"This member is not suspended","এই সুবিধার জন্য আগে লোডার 5.0 বসাতে হবে":"This feature needs loader 5.0 installed first","একই সদস্যকে হস্তান্তর করা যায় না":"Cannot transfer to the same member","এটি UIF সার্ভারের ফাইল নয়":"This is not a UIF server file","এটি আগেই বাতিল হয়েছে":"This has already been cancelled","এটি ফেরত চিহ্নিত নয়":"This is not marked as returned","এডমিন এখনো নোটিফিকেশন সেটআপ করেননি":"The admin has not set up notifications yet","কমপক্ষে ২টি অপশন দিন":"Give at least 2 options","কাউকে বাছাই করা হয়নি":"No one was selected","কারণ লিখুন":"Please write a reason","কোড মেলেনি — এই সংস্করণ নিরাপদ নয়":"Code did not match — this version is not safe","কোথা থেকে খরচ হলো বাছাই করুন":"Select where the expense was paid from","কোথায় জমা হলো বাছাই করুন":"Select where it was deposited","কোনো অপেক্ষমাণ রিকোয়েস্ট নেই":"No pending request","গ্রহীতা সদস্য নিষ্ক্রিয় — আগে সক্রিয় করুন":"The receiving member is inactive — activate them first","গ্রহীতা সদস্য পাওয়া যায়নি":"Receiving member not found","চাঁদার তালিকায় আপনার নাম নেই — অ্যাডমিনকে জানান":"Your name is not in the contribution list — please tell the admin","ছবি রাখা যায়নি — অ্যাডমিনকে জানান":"The photo could not be saved — please tell the admin","ছবি সঠিক নয় বা খুব বড়":"The photo is invalid or too large","ছবিটি খুব বড় — অন্য একটি ছবি দিন":"The photo is too large — please choose another one","ছবিটি পড়া যায়নি — আবার ছবি দিন":"The photo could not be read — please upload it again","ছবিটি পাওয়া যায়নি (মুছে গেছে)":"The photo was not found (deleted)","জমা পাওয়া যায়নি":"Payment not found","জরিমানা বাছাই করুন":"Select a fine","জরিমানার ধরন বাছাই করুন":"Select the fine type","জরিমানার পরিমাণ সঠিক নয়":"Invalid fine amount","টাকার পরিমাণ লিখুন":"Please enter the amount","টাকার পরিমাণ সঠিক নয় (০-এর বেশি লিখুন)":"Invalid amount (enter more than 0)","টোকেন সঠিক নয়":"Invalid token","ডেটা বদলে গেছে, রিফ্রেশ করে আবার চেষ্টা করুন":"The data has changed, please refresh and try again","তারিখ দিন":"Please enter a date","তারিখ সঠিক নয় (দিন-মাস-বছর)":"Invalid date (day-month-year)","দাতা ও গ্রহীতা দুজনকেই বাছাই করুন":"Select both the giver and the receiver","দাতা সদস্য নিষ্ক্রিয়":"The giving member is inactive","দাতা সদস্য পাওয়া যায়নি":"Giving member not found","ধরন সঠিক নয়":"Invalid type","নতুন কোডে লেখার ভুল আছে — চালু করা হয়নি":"The new code has a syntax error — not activated","নতুন পাসওয়ার্ড আগেরটা থেকে আলাদা হতে হবে":"The new password must be different from the old one","নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে":"The new password must be at least 6 characters","নাম পাওয়া যায়নি":"Name not found","নাম লিখুন":"Please enter a name","নাম সংখ্যা সঠিক নয়":"Invalid number of shares","নাম সঠিক নয়":"Invalid name","নাম্বারের ধরন বাছাই করুন":"Select the number type","নাম্বারের শেষ ৪ সংখ্যা লিখুন":"Enter the last 4 digits of the number","নিশ্চিত করতে সঠিক বছর লিখুন":"Enter the correct year to confirm","নোটিফিকেশন আইডি সঠিক নয়":"Invalid notification ID","নোটিফিকেশনটি পাওয়া যায়নি":"Notification not found","পাওয়া যায়নি":"Not found","পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে":"The password must be at least 6 characters","পুরো ৬৪ অক্ষরের কোড দিন (0-9, a-f)":"Enter the full 64-character code (0-9, a-f)","পুরোনো বছরের হস্তান্তর বাতিল করা যায় না":"A previous year's transfer cannot be cancelled","প্রশ্ন লিখুন":"Please write the question","ফেরার মতো আগের সংস্করণ নেই":"No previous version to roll back to","বছর সঠিক নয়":"Invalid year","বর্তমান পাসওয়ার্ড ভুল":"The current password is wrong","বাকি জরিমানা পাওয়া যায়নি":"No due fine found","বাতিল রিকোয়েস্ট বদলানো যাবে না":"A cancelled request cannot be changed","বাতিলের কারণ লিখুন (কমপক্ষে ৩ অক্ষর)":"Write the reason for cancelling (at least 3 characters)","ব্যবহারকারী পাওয়া যায়নি":"User not found","ব্যাংকের রশিদের ছবি দিন":"Please add a photo of the bank receipt","ব্যাকআপের অনুমতি নেই — Apps Script-এ backupSetup Run করুন":"No backup permission — run backupSetup in Apps Script","ভোট পাওয়া যায়নি":"Poll not found","মাস সঠিক নয়":"Invalid month","মাস সঠিক নয় (চলতি বছরের এ মাস পর্যন্ত)":"Invalid month (up to this month of the current year)","রিকোয়েস্ট পাওয়া যায়নি":"Request not found","শিরোনাম ও বার্তা লিখুন":"Please write a title and message","শিরোনাম লিখুন":"Please write a title","শুধু অ্যাডমিন":"Admins only","শুধু ক্যাশিয়ার বা অ্যাডমিন":"Cashier or admin only","শুধু নিজের ছবি বদলানো যায়":"You can only change your own photo","শুধু নিজের রশিদ দেখা যাবে":"You can only view your own receipts","শুধু নিজের রিকোয়েস্ট বাতিল করা যাবে":"You can only cancel your own requests","শুধু পেন্ডিং রিকোয়েস্ট বাতিল করা যাবে":"Only pending requests can be cancelled","শুধু বাতিল করা জমা মোছা যায় — আগে বাতিল করুন":"Only cancelled payments can be deleted — cancel it first","শুধু সক্রিয় সদস্যরা ভোট দিতে পারবেন":"Only active members can vote","শুরু ও শেষ মাস সঠিক নয়":"Invalid start and end months","শেষ তারিখ আজ বা পরের কোনো দিন হতে হবে":"The end date must be today or later","শেষ তারিখ দিন":"Please enter an end date","শেষ তারিখ দিন-মাস-বছর আকারে লিখুন":"Write the end date as day-month-year","সঠিক নাম্বার দিন: ০১ দিয়ে শুরু, ১১ সংখ্যা":"Enter a valid number: starts with 01, 11 digits","সঠিক মেসেঞ্জার লিংক দিন (https://m.me/... )":"Enter a valid Messenger link (https://m.me/... )","সঠিক লিংক দিন (https:// দিয়ে শুরু)":"Enter a valid link (starting with https://)","সঠিক সংখ্যা লিখুন":"Enter a valid number","সদস্য পাওয়া যায়নি":"Member not found","সদস্যের সারি পাওয়া যায়নি":"Member row not found","সর্বোচ্চ ১ বছরের জন্য স্থগিত করা যায়":"Can be suspended for at most 1 year","সর্বোচ্চ ১২টি সময়কাল":"At most 12 periods","সারি পাওয়া যায়নি":"Row not found","সিদ্ধান্ত আগেই দেওয়া — বদলাতে অ্যাডমিনকে জানান":"Decision already made — tell the admin to change it","সেটিং ফাইল যাচাই মেলেনি":"Settings file verification failed","স্থানান্তরের জায়গা সঠিক নয়":"Invalid transfer destination","হস্তান্তর পাওয়া যায়নি":"Transfer not found","হস্তান্তরের কারণ লিখুন (কমপক্ষে ৩ অক্ষর)":"Write the reason for the transfer (at least 3 characters)","হার সঠিক নয়":"Invalid rate","\"জমা হয়েছে\" বা \"হয়নি\" বাছাই করুন":"Select \"Received\" or \"Not received\"","এই নামে সদস্য আছে — \"বর্তমান সদস্য\" বাছুন":"A member with this name exists — choose \"Existing member\"","শুধু \"বাতিল\" বা \"হয়নি\" রিকোয়েস্ট মোছা যায়":"Only \"cancelled\" or \"not received\" requests can be deleted"};
  const ED = [
    ["^Firebase-এ ঢোকা যায়নি: ", "Could not sign in to Firebase: "], ["^অজানা কাজ: ", "Unknown action: "], ["^শিট পাওয়া যায়নি: ", "Sheet not found: "],
    ["^পাঠানো যায়নি \\(", "Could not send ("], ["^(.+) সালের হিসাব আগেই সংরক্ষণ করা হয়েছে$", "The accounts for $1 have already been saved"],
    ["^গ্রহীতার কাছে এখন ([০-৯0-9.]+)টি নাম — বাতিল করা যাচ্ছে না$", "The receiver now has $1 share(s) — cannot cancel"],
    ["^দাতার ([০-৯0-9.]+)টির বেশি নাম নেই \\(সেই মাস থেকে\\)$", "The giver does not have more than $1 share(s) (from that month)"],
    ["^জরিমানার পুরো টাকা \\((.+) ৳\\) না পাঠালে জরিমানা জমা হবে না$", "The fine is not recorded unless the full amount (৳ $1) is sent"],
    // 9.7: একসাথে কয়েক মাসের জরিমানা
    ["^মোট জরিমানা ঠিক (.+) ৳ — কম বা বেশি দেওয়া যাবে না।$", "The total fine is exactly ৳ $1 — no more, no less."],
    ["^(\\S+) মাসের জরিমানা বাকি পাওয়া যায়নি$", "No unpaid fine found for $1"],
    ["^(\\S+) মাসের জরিমানার একটি রিকোয়েস্ট আগেই অপেক্ষায় — সেটি বাদ দিয়ে পাঠান$", "A request for the $1 fine is already pending — leave it out and send again"],
    ["^একসাথে সর্বোচ্চ ১২টি জরিমানা দেওয়া যায়$", "At most 12 fines can be paid together"],
    ["^হাতের নগদ (.+) — এর বেশি জমা দেওয়া যায় না$", "Cash in hand is $1 — cannot deposit more than that"],
    ["^শুধু নতুন সংস্করণে যাওয়া যায় \\(এখন (.+), এটি (.+)\\)। আগেরটায় ফিরতে \"↩️ আগের সংস্করণে ফিরুন\" চাপুন।$", "You can only move to a newer version (now $1, this is $2). To go back, tap \"↩️ Roll back\"."],
    ["^(\\S+) মাসের নির্ধারিত ([০-৯0-9.,]+) ৳, জমা ([০-৯0-9.,]+) ৳(?:, যাচাইয়ের অপেক্ষায় ([০-৯0-9.,]+) ৳)? — এ মাসে সর্বোচ্চ ([০-৯0-9.,]+) ৳ দেওয়া যাবে। বাড়তি টাকা দিতে \"➕ অতিরিক্ত চাঁদা\" বেছে নিন।$", function (_, m, a, b, c, d) { return m + ": due ৳ " + a + ", paid ৳ " + b + (c ? ", awaiting check ৳ " + c : "") + " — at most ৳ " + d + " can be paid this month. To pay extra, choose \"➕ Extra contribution\"."; }]
  ].map(function (x) { return [new RegExp(x[0]), x[1]]; });
  function srvEn(s) {
    s = String(s == null ? "" : s); if (!BN.test(s)) return s;
    let w = E[s]; if (!w) { for (let i = 0; i < ED.length; i++) if (ED[i][0].test(s)) { w = s.replace(ED[i][0], ED[i][1]); break; } }
    if (!w) return s;
    MB.forEach(function (m, i) { w = w.split(m).join(ME[i]); });
    return w.replace(/[০-৯]/g, function (c) { return "০১২৩৪৫৬৭৮৯".indexOf(c); }).replace(/([\d,]+(?:\.\d+)?) ৳/g, "৳ $1");
  }
  G.srvEn = srvEn;
})(typeof self !== "undefined" ? self : this);
