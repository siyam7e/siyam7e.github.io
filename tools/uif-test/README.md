# UIF অ্যাপ পরীক্ষা (নকল ডেটা দিয়ে)

এই স্ক্রিপ্টগুলো অ্যাপটি ব্রাউজারে খুলে লগইনের ভেতরের সব পেজ পরীক্ষা করে।

- **ডেটা:** সব ডেটা কাল্পনিক (`mockdata.js`)। আসল সদস্যদের কোনো তথ্য এখানে নেই।
- **সার্ভার:** আসল সার্ভারে কোনো অনুরোধ যায় না, পাসওয়ার্ডও লাগে না।
- **দরকার:** Node 22 বা নতুন সংস্করণ, আর Playwright (`npm i playwright`, তারপর `npx playwright install chromium`)।

| ফাইল | কাজ |
|---|---|
| `mockdata.js` | ১০ জন কাল্পনিক সদস্যের চাঁদা, জরিমানা, বিনিয়োগ, নোটিশ, ভোট |
| `app.js` | অ্যাপ খুলে নকল সার্ভার দিয়ে লগইন করে। `node app.js admin` চালালে `home.png` তৈরি হয় |
| `measure.js` | ২৪টি পেজের প্রতিটি লেখার মাপ নেয়: ফন্ট, লাইন সংখ্যা, কাটা পড়া, শেষ লাইনে একা শব্দ |
| `cmp.js` | দুটি মাপ তুলনা করে দেখায় কোন লেখা নতুন করে দুই লাইনে গেছে, কাটা পড়েছে বা ১২px-এর ছোট |
| `verify.js` | ৪৪px-এর ছোট বোতাম খোঁজে, আর সাহায্য বোতাম কোনো লেখা ঢাকে কিনা দেখে |

## পরিবর্তনের আগে-পরে তুলনা

```sh
cd tools/uif-test
git show HEAD:index.html > /tmp/old.html     # পুরোনো কপি (একই ফোল্ডারের ছবি/ফাইল লাগবে না)
APP=file:///tmp/old.html node measure.js before.json
node measure.js after.json
node cmp.js before.json after.json
DEV="Galaxy S8" node measure.js after360.json   # ছোট ফোন (৩৬০px)
node verify.js admin
```
