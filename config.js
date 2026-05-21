// ============================================================
//  Photo Booth — Configuration
//  Edit the three values below before deploying. Nothing else
//  in this app needs to be touched.
// ============================================================

window.CONFIG = {
  // From your Cloudinary dashboard. Looks like "dxyz123abc".
  cloudinaryCloud: 'dvkaxqmis',

  // The name of the unsigned upload preset you created in Cloudinary.
  // Settings → Upload → Add upload preset → Signing Mode: Unsigned.
  cloudinaryPreset: 'photo_booth',

  // Shown on the home screen, the photo frame caption, and the guest landing page.
  appTitle: 'Birthday Photo Booth',

  // Set to false to silence the shutter click and countdown beeps.
  soundsEnabled: true
};
