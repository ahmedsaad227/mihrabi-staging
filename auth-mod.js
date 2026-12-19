/* Google sign-in through the modular Firebase SDK.
   The bundled SDK in firebase-bundle.js signs in with a redirect on Android
   Chrome, where the storage partition loses the result and the user lands back
   with auth/internal-error. The modular SDK keeps the result in
   browserLocalPersistence and can use a popup, which survives the partition. */
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, setPersistence, browserLocalPersistence, GoogleAuthProvider,
  signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

var CFG = {
  apiKey: 'AIzaSyDG1oSS23Qu6sBWFaKxprdqQcvAOueGSOs',
  authDomain: 'mihrabi-app.firebaseapp.com',
  projectId: 'mihrabi-app',
  storageBucket: 'mihrabi-app.appspot.com',
  messagingSenderId: '743099379741',
  appId: '1:743099379741:web:c50ca4aaa2b743f9a8d6f4'
};

function friendly(code) {
  var c = String(code || '');
  if (/popup-closed-by-user|cancelled-popup-request/.test(c)) return 'اتقفلت نافذة جوجل قبل ما تخلص. جرّب تاني.';
  if (/popup-blocked/.test(c)) return 'المتصفح منع نافذة جوجل. جرّب تاني بعد ما تسمح بالنوافذ.';
  if (/network/.test(c)) return 'النت مش واصل. اتأكد من الاتصال وجرّب تاني.';
  if (/unauthorized-domain/.test(c)) return 'الدخول بجوجل مش متاح من العنوان ده.';
  return 'تعذر إتمام العملية. جرّب تاني بعد شوية.';
}

var api = {
  ready: false,
  auth: null,
  signIn: function () {
    if (!api.auth) return Promise.reject(new Error('auth-not-ready'));
    var prov = new GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    return setPersistence(api.auth, browserLocalPersistence)
      .then(function () { return signInWithPopup(api.auth, prov); })
      .catch(function (e) {
        var code = (e && e.code) || '';
        console.warn('[mih-auth] popup failed:', code, e && e.message);
        if (/popup-blocked|cancelled-popup-request|operation-not-supported/.test(code)) {
          return signInWithRedirect(api.auth, prov);
        }
        throw e;
      })
      .catch(function (e) {
        console.warn('[mih-auth] sign-in failed:', (e && e.code) || '', e && e.message);
        var err = new Error(friendly(e && e.code));
        err.code = (e && e.code) || 'auth/unknown';
        throw err;
      });
  },
  onAuth: function (cb) { if (api.auth) onAuthStateChanged(api.auth, cb); },
  signOut: function () { return api.auth ? signOut(api.auth) : Promise.resolve(); },
  current: function () { return api.auth && api.auth.currentUser; }
};

try {
  var app = getApps().length ? getApps()[0] : initializeApp(CFG);
  api.auth = getAuth(app);
  setPersistence(api.auth, browserLocalPersistence).catch(function () {});
  getRedirectResult(api.auth).catch(function (e) {
    console.warn('[mih-auth] redirect result:', (e && e.code) || '', e && e.message);
  });
  api.ready = true;
} catch (e) {
  console.warn('[mih-auth] init failed:', (e && e.code) || '', e && e.message);
}

window.MIH_AUTH = api;
window.dispatchEvent(new Event('mih-auth-ready'));
