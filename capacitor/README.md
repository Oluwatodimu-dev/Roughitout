# iPhone / iPad app (Capacitor)
Apple requires a Mac with Xcode and a paid Apple Developer account. Not needed for launch: iPhone users can install from Safari (Share → Add to Home Screen).

```
npm i @capacitor/core @capacitor/cli @capacitor/ios
RELEASE=1 ... node scripts/build.js        # make dist/ first (see DEPLOY.md)
npx cap init "Rough It Out" com.deevahdev.roughitout --web-dir dist
npx cap add ios && npx cap sync && npx cap open ios
```
In Xcode: set your team, add the camera usage text (NSCameraUsageDescription: "Rough It Out uses the camera to scan maths problems you choose to ask about."), then archive and upload.

**Apple review notes:** Apple rejects apps that are only a website. Explain the offline calculator and solvers (they work with no internet) and the native install. If you sell Pro inside the iPhone app, Apple requires its in-app purchase system, not Paystack. Selling Pro on your website and letting people enter a code is the usual workaround; read Apple's current rules before you submit.
