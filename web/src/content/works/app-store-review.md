---
title: Getting a real-money gaming app through App Store review
year: 2026
role: Mobile Engineer · Releases & store submissions
tags: [React Native, App Store review, Real-money gaming, ATT, Compliance]
---

Chopwin is a real-money betting and casino app that runs in several African markets. I own its builds and store submissions. When we took the iOS apps for The Gambia and Uganda to the App Store, I expected one or two rounds of review. It took more than two months.

This is what Apple asked for, what was actually behind each request, and the process I use now so it doesn't happen again.

## Why gambling apps are different

Most apps go through review on the general guidelines. Real-money gaming apps also fall under guideline **5.3.4**. Apple wants to see that you're licensed where you operate, that the app is restricted to those places, and that the reviewer understands exactly what's inside it. Reviewers also look harder at every SDK you ship, because data collection matters more in an app that moves money.

I submitted both markets in parallel, so every fix went into two builds and two review threads at once.

## The rejections, in order

### 1. External services

Apple wanted to know which outside services the app talks to: payments, game providers, analytics and verification.

**Fix:** I listed every external service and what it does in the App Review notes. It's a small thing, but without it the reviewer has to guess, and a reviewer who has to guess is more likely to reject.

### 2. An index of the games

A casino section can hold hundreds of games from different providers. Apple asked for a list.

**Fix:** I built a spreadsheet of the games and linked it in the review notes, so the reviewer could see the whole catalogue without hunting through the app.

### 3. Geo-restriction

To satisfy 5.3.4, the app has to work only where it's licensed. Apple doesn't take your word for it; the reviewer tests it.

**Fix:** We added IP-based geo-restriction. The backend team built the location check, and I made the changes in the app to handle blocked regions. The build I submitted was actually restricted, so when Apple tested it from outside our markets, it behaved the way we said it would.

### 4. TrueDepth

This one surprised me. Apple flagged use of the TrueDepth camera API, which we don't call anywhere in our own code.

The cause was the **Smile ID SDK**, which we use for identity verification. Its selfie step uses face tracking as a liveness check, to confirm a real person is in front of the camera. On the SDK version we shipped at the time (11.2.1), Apple detected the TrueDepth API inside the SDK, and the reviewer wanted to know what face data the app reads, where it goes and why.

**Fix:** I answered with two things:

- The sections of our **privacy policy** that explain how we handle face data
- Smile ID's own **App Store submission guide**, which at the time documented how the SDK uses the TrueDepth API and what it does with that data

Pointing Apple to the SDK vendor's documentation, instead of trying to explain someone else's code myself, made the answer clear and easy to check.

Smile ID's guide now says the iOS sources of its newer React Native (Expo) SDK (12.1.1) reference no ARKit, so if you're on a recent version you may never see this flag.

**Lesson:** you're responsible for everything your SDKs do, not just your own code. If an SDK touches a sensitive API, declare it in your review notes before Apple asks.

### 5. App completeness (guideline 2.1)

Apple said it couldn't review enough of the app.

**Fix:** I added more screenshots and a screen recording walking through the app's main features. The reviewer now had the full picture without needing to set up a funded account. After this round, both apps were approved.

### 6. After launch: App Tracking Transparency

Once the apps were live, we added **AppsFlyer**, our marketing attribution SDK, and the first update that included it was rejected. AppsFlyer uses the device's advertising identifier, and on iOS that requires asking the user first through the App Tracking Transparency prompt.

**Fix:** I implemented the ATT prompt and submitted a screen recording showing it, and the update was approved.

## The waiting was the hardest part

Each fix was usually small. The real cost was time: some replies took a long time, and early on the submission sat waiting with no movement. I used Apple's **expedited review request** to get it moving again.

Two lessons came out of that:

- Every round of review costs days, so fixing issues one at a time is the slowest possible way to do it.
- If you answer every likely question up front, there's much less to go back and forth on.

## The result

- **Approved:** Chopwin for The Gambia and Uganda on the App Store
- **Rejections:** five before launch, and one more on the first update with a new SDK
- **Total time:** a little over two months, with both markets handled in parallel
- **Now:** updates are usually approved within about two days

## What I do now: the pre-submission pack

Before any submission, I prepare a document that answers Apple's questions before they ask them:

- **External services:** every third-party service and what it does
- **Game index:** an up-to-date list of the games in the app
- **Licensing:** the licence documents for each market, ready to attach
- **Geo-restriction:** how it works, and confirmation that the submitted build enforces it
- **SDK audit:** for each SDK, which sensitive APIs it touches (camera, TrueDepth, advertising ID) and whether it needs a permission prompt or an explanation
- **Privacy answers:** the privacy policy sections covering sensitive data such as face data, plus each SDK vendor's App Store guidance where it exists
- **Screen recordings:** the main features and the ATT prompt, recorded before submission rather than after a rejection
- **Escalation rule:** if a reply takes more than a week, I request an expedited review

## What I'd tell another developer

1. **Read guideline 5.3.4 before you write any code**, if your app touches real money.
2. **Audit your SDKs, not just your code.** Two of the six issues came from third-party SDKs.
3. **Write review notes for a stranger.** The reviewer has a few minutes and no context, so give them everything.
4. **Record videos up front.** A two-minute screen recording answers questions that would otherwise cost you a week each.
5. **Don't wait quietly.** If review stalls, use the expedite request.
