(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }

  add({
    id: "cold-start",
    group: "Signed in",
    title: "Cold start",
    summary: "Every launch calls account.get(). 401 shows the auth screens. A required unverified email stays on verification. An unfinished MFA challenge stays on the challenge. Only then do you load the profiles row and subscribe.",
    scope: "current session, or none when the call 401s",
    before: [
      "[[login|Login]], [[register|Register]], [[otp|OTP]], or [[magic-link|Magic link]] has a place to land.",
      "[[verification|Verification]] and [[mfa|MFA]] screens exist.",
      "The profiles table and the users.*.create function from [[functions|Functions]] exist before you expect a row."
    ],
    steps: [
      "Call account.get() before you render home.",
      "401: clear any user you kept in memory and show auth. On Next.js, a cookie that merely exists is not enough. Middleware can check the cookie is present. The layout still calls get().",
      "If your project requires a verified email and user.emailVerification is false, show verification and stop.",
      "If MFA is required and this session has not finished the challenge, show the challenge and stop. See [[mfa|MFA]].",
      "Load profiles with row id user.$id. A 404 means the create-user function has not finished or it failed. Retry once, then show a setup error.",
      "Subscribe to that row. On logout, unsubscribe, delete the current session, and drop the in-memory user. Next.js also deletes the cookie."
    ],
    blocks: [{
      title: "Gate",
      returns: "Either a user plus a profile row, or a named screen: auth, mfa, verify, or setup. AppwriteException.code 401 is the unsigned path, except type user_more_factors_required, which means signed in but the MFA challenge is still owed. 404 on the profile is a different problem.",
      files: [{
        path: { react: "src/boot.js", next: "lib/boot.js", native: "src/boot.js" },
        note: "boot() runs before any screen and returns what to show.",
        code: {
          react: [
            "import { AppwriteException } from 'appwrite';",
            "import { account, tables, DATABASE_ID } from './lib/appwrite';",
            "",
            "export async function boot() {",
            "  try {",
            "    const user = await account.get();",
            "    if (!user.emailVerification) return { screen: 'verify', user };",
            "    const profile = await tables.getRow({",
            "      databaseId: DATABASE_ID, tableId: 'profiles', rowId: user.$id,",
            "    });",
            "    return { screen: 'home', user, profile };",
            "  } catch (error) {",
            "    if (error instanceof AppwriteException && error.type === 'user_more_factors_required') {",
            "      return { screen: 'mfa' };",
            "    }",
            "    if (error instanceof AppwriteException && error.code === 401) {",
            "      return { screen: 'auth' };",
            "    }",
            "    if (error instanceof AppwriteException && error.code === 404) {",
            "      return { screen: 'setup' };",
            "    }",
            "    throw error;",
            "  }",
            "}"
          ].join("\n"),
          next: [
            "import { AppwriteException } from 'node-appwrite';",
            "import { redirect } from 'next/navigation';",
            "import { createSessionClient } from './appwrite';",
            "",
            "export async function boot() {",
            "  const { account, tables } = await createSessionClient();",
            "  try {",
            "    const user = await account.get();",
            "    if (!user.emailVerification) redirect('/verify');",
            "    const profile = await tables.getRow({",
            "      databaseId: process.env.APPWRITE_DATABASE_ID,",
            "      tableId: 'profiles', rowId: user.$id,",
            "    });",
            "    return { user, profile };",
            "  } catch (error) {",
            "    if (error instanceof AppwriteException && error.type === 'user_more_factors_required') redirect('/mfa');",
            "    if (error instanceof AppwriteException && error.code === 401) redirect('/login');",
            "    throw error;",
            "  }",
            "}"
          ].join("\n"),
          native: [
            "import { AppwriteException } from 'react-native-appwrite';",
            "import { account, tables, DATABASE_ID } from './lib/appwrite';",
            "",
            "export async function boot() {",
            "  try {",
            "    const user = await account.get();",
            "    if (!user.emailVerification) return { screen: 'verify', user };",
            "    const profile = await tables.getRow({",
            "      databaseId: DATABASE_ID, tableId: 'profiles', rowId: user.$id,",
            "    });",
            "    return { screen: 'home', user, profile };",
            "  } catch (error) {",
            "    if (error instanceof AppwriteException && error.type === 'user_more_factors_required') {",
            "      return { screen: 'mfa' };",
            "    }",
            "    if (error instanceof AppwriteException && error.code === 401) {",
            "      return { screen: 'auth' };",
            "    }",
            "    throw error;",
            "  }",
            "}"
          ].join("\n")
        }
      }, {
        path: { react: "src/App.jsx", next: "app/app/layout.js", native: "App.js" },
        note: "The root calls boot() once. Nothing else renders until it answers.",
        code: {
          react: [
            "import { useEffect, useState } from 'react';",
            "import { boot } from './boot';",
            "",
            "export default function App() {",
            "  const [state, setState] = useState(null);",
            "  useEffect(() => { boot().then(setState); }, []);",
            "",
            "  if (!state) return <p>Loading...</p>;",
            "  if (state.screen !== 'home') return <p>Show the {state.screen} screen.</p>;",
            "  return <p>Hello {state.user.name}</p>;",
            "}"
          ].join("\n"),
          next: [
            "import { boot } from '@/lib/boot';",
            "",
            "export default async function Layout({ children }) {",
            "  const { user } = await boot();",
            "  return (",
            "    <>",
            "      <header>{user.name}</header>",
            "      {children}",
            "    </>",
            "  );",
            "}"
          ].join("\n"),
          native: [
            "import { useEffect, useState } from 'react';",
            "import { Text } from 'react-native';",
            "import { boot } from './src/boot';",
            "",
            "export default function App() {",
            "  const [state, setState] = useState(null);",
            "  useEffect(() => { boot().then(setState); }, []);",
            "",
            "  if (!state) return <Text>Loading...</Text>;",
            "  if (state.screen !== 'home') return <Text>Show the {state.screen} screen.</Text>;",
            "  return <Text>Hello {state.user.name}</Text>;",
            "}"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Only hide the home link when get() fails, and still mount a child that calls listRows. That child runs, and the 401 becomes a blank error instead of the login screen."
  });

  add({
    id: "profile",
    group: "Signed in",
    title: "Profile",
    summary: "The account holds name, email, phone, and prefs. Prefs are small device settings such as theme. The public profile is a profiles row whose id is the user id: display name, bio, avatar file id. The create-user function inserts that row. This screen does not grant labels.",
    scope: "current session for account fields; row permissions for the profiles table",
    before: ["[[cold-start|Cold start]] can load the user.", "profiles exists. See [[db-linking|Database]] and [[functions|Functions]]."],
    steps: [
      "Show account.get() for the login email and name.",
      "updateName, updatePrefs, updatePassword (needs the old password), updateEmail (needs the current password, then [[verification|verification]] again), updatePhone (then phone verification).",
      "Read and update the profiles row separately. Other people can read it only if the function set Permission.read for them."
    ],
    blocks: [{
      title: "Account fields and prefs",
      returns: "Each update returns the user. prefs is an object you replace in full when you call updatePrefs, so read getPrefs first and copy the keys you are not changing.",
      code: {
        react: [
          "const me = await account.get();",
          "await account.updateName({ name });",
          "const prefs = await account.getPrefs();",
          "await account.updatePrefs({ prefs: { ...prefs, theme: 'dark' } });",
          "await account.updatePassword({ password: nextPassword, oldPassword });",
          "await account.updateEmail({ email: nextEmail, password });",
          "await account.updatePhone({ phone, password });"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "const me = await account.get();",
          "await account.updateName({ name });",
          "const prefs = await account.getPrefs();",
          "await account.updatePrefs({ prefs: { ...prefs, theme: 'dark' } });",
          "await account.updatePassword({ password: nextPassword, oldPassword });",
          "await account.updateEmail({ email: nextEmail, password });"
        ].join("\n"),
        native: [
          "const me = await account.get();",
          "await account.updateName({ name });",
          "const prefs = await account.getPrefs();",
          "await account.updatePrefs({ prefs: { ...prefs, theme: 'dark' } });",
          "await account.updatePassword({ password: nextPassword, oldPassword });",
          "await account.updatePhone({ phone, password });"
        ].join("\n")
      }
    }, {
      title: "Public profile row",
      returns: "The row you stored. $id matches the user id. A 403 means the function did not grant this user update on their own row.",
      code: {
        react: [
          "import { Permission, Role } from 'appwrite';",
          "",
          "const profile = await tables.getRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "});",
          "await tables.updateRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { displayName, bio },",
          "});",
          "",
          "// The function that creates the row sets:",
          "// Permission.read(Role.users()),",
          "// Permission.update(Role.user(userId)),",
          "// Permission.delete(Role.user(userId))"
        ].join("\n"),
        next: [
          "const { tables, account } = await createSessionClient();",
          "const me = await account.get();",
          "await tables.updateRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { displayName, bio },",
          "});"
        ].join("\n"),
        native: [
          "const profile = await tables.getRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "});",
          "await tables.updateRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { displayName, bio },",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Store the public bio in prefs and expect another user to read it. Prefs are on the account, and other users cannot call account.get() for you."
  });

  add({
    id: "avatars",
    group: "Signed in",
    title: "Avatars",
    summary: "Avatars can draw initials, a generated image, a QR code, a flag, a browser icon, a card icon, a favicon, and a screenshot. getPhoto returns the best photo Appwrite knows for a user: an uploaded photo, then the OAuth identity photo, Gravatar, Libravatar, initials, and a placeholder. avatars.updatePhoto uploads that photo, at most 5 MB of png, jpg, or webp. deletePhoto puts the placeholder back.",
    scope: "a session for updatePhoto, deletePhoto, and the current user's getPhoto; none for the generators",
    before: ["You have a name from [[profile|Profile]].", "For a photo other people should see beside a post, getPhoto with their userId is enough. Keep the Storage route in the second block for a picture you crop or moderate yourself."],
    steps: [
      "Upload with avatars.updatePhoto. getPhoto returns it from then on, ahead of Google or Gravatar.",
      "Show getPhoto. It falls back to initials on its own, so you rarely call getInitials yourself.",
      "On the web, getPhoto and getInitials return a URL string you can put in an img src. On a phone, the getPhotoURL and getInitialsURL helpers do the same. Next.js gets bytes, so serve them from a route.",
      "Pass output: 'auto' (ImageFormat.Auto) to let the server choose webp or avif for the browser asking.",
      "A bare img or Image request does not carry a header-based session. If the photo is 401, request it through the SDK or a server route."
    ],
    blocks: [{
      title: "Show a photo, and the other generators",
      returns: "On the web and in React Native, URL strings. On node-appwrite, an ArrayBuffer with the image bytes, which the route returns as the response.",
      code: {
        react: [
          "import { Avatars, ImageFormat } from 'appwrite';",
          "const avatars = new Avatars(client);",
          "",
          "// Uploaded photo, else identity photo, else Gravatar, else initials.",
          "const src = avatars.getPhoto({ userId: me.$id, width: 128, height: 128, output: ImageFormat.Auto });",
          "const initials = avatars.getInitials({ name: me.name, width: 128, height: 128 });",
          "",
          "avatars.getQR({ text: 'https://<APP_HOST>/u/' + me.$id });",
          "avatars.getFlag({ code: 'us' });",
          "avatars.getImage({ url: 'https://example.com/logo.png' });",
          "avatars.getFavicon({ url: 'https://example.com' });",
          "avatars.getBrowser({ code: 'ch' });",
          "avatars.getCreditCard({ code: 'visa' });",
          "avatars.getScreenshot({ url: 'https://example.com' });"
        ].join("\n"),
        next: [
          "// app/avatar/[userId]/route.js",
          "import { Avatars } from 'node-appwrite';",
          "import { createSessionClient } from '@/lib/appwrite';",
          "",
          "export async function GET(request, { params }) {",
          "  const { userId } = await params;",
          "  const { client } = await createSessionClient();",
          "  const bytes = await new Avatars(client).getPhoto({",
          "    userId, width: 128, height: 128, output: 'webp',",
          "  });",
          "  return new Response(bytes, {",
          "    headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=300' },",
          "  });",
          "}",
          "",
          "// In a page: <img src={`/avatar/${user.$id}`} width={128} height={128} alt='' />"
        ].join("\n"),
        native: [
          "import { Image } from 'react-native';",
          "import { Avatars } from 'react-native-appwrite';",
          "const avatars = new Avatars(client);",
          "",
          "// The URL helpers take positional arguments: width, height, quality, output, rating, userId.",
          "const uri = avatars.getPhotoURL(128, 128, undefined, 'auto', undefined, me.$id).toString();",
          "<Image source={{ uri }} style={{ width: 64, height: 64, borderRadius: 32 }} />;",
          "",
          "avatars.getInitialsURL(me.name, 128, 128);",
          "avatars.getQRURL('https://<APP_HOST>/u/' + me.$id);",
          "avatars.getFlagURL('us');"
        ].join("\n")
      }
    }, {
      title: "Upload the user's photo",
      body: "One call. The photo is stored on the account, not in your bucket, and getPhoto returns it everywhere.",
      returns: "The account. getPhoto now returns the upload. deletePhoto returns an empty object and stores the placeholder, which then wins over Google and Gravatar until a new upload.",
      files: [{
        path: { react: "src/lib/myPhoto.js", next: "app/actions/myPhoto.js", native: "src/lib/myPhoto.js" },
        note: "React and React Native call the client SDK. Next.js reads the file from the form and sends it with the visitor's session.",
        code: {
          react: [
            "import { Avatars } from 'appwrite';",
            "import { client } from './appwrite';",
            "",
            "const avatars = new Avatars(client);",
            "",
            "export async function uploadMyPhoto(file, onPercent) {",
            "  if (file.size > 5 * 1024 * 1024) throw new Error('Pick a photo under 5 MB.');",
            "  await avatars.updatePhoto({",
            "    file,",
            "    onProgress: (event) => onPercent(event.progress),",
            "  });",
            "}",
            "",
            "export const removeMyPhoto = () => avatars.deletePhoto();"
          ].join("\n"),
          next: [
            "'use server';",
            "import { Avatars } from 'node-appwrite';",
            "import { createSessionClient } from '@/lib/appwrite';",
            "",
            "export async function uploadMyPhoto(formData) {",
            "  const file = formData.get('photo');",
            "  if (!(file instanceof File) || file.size > 5 * 1024 * 1024) {",
            "    return { message: 'Pick a photo under 5 MB.' };",
            "  }",
            "  const { client } = await createSessionClient();",
            "  await new Avatars(client).updatePhoto({ file });",
            "}"
          ].join("\n"),
          native: [
            "import * as ImagePicker from 'expo-image-picker';",
            "import { Avatars } from 'react-native-appwrite';",
            "import { client } from './appwrite';",
            "",
            "const avatars = new Avatars(client);",
            "",
            "export async function uploadMyPhoto() {",
            "  const picked = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1] });",
            "  if (picked.canceled) return;",
            "  const asset = picked.assets[0];",
            "  if (asset.fileSize > 5 * 1024 * 1024) throw new Error('Pick a photo under 5 MB.');",
            "  await avatars.updatePhoto({",
            "    file: { name: asset.fileName ?? 'photo.jpg', type: asset.mimeType ?? 'image/jpeg', size: asset.fileSize, uri: asset.uri },",
            "  });",
            "}"
          ].join("\n")
        }
      }]
    }, {
      title: "Or keep the photo in your own bucket",
      returns: "A file. Save file.$id onto the profile row as avatarFileId. getPhoto does not see this file, so show it with getFilePreview. Use this when you crop, moderate, or keep several pictures per person.",
      code: {
        react: [
          "import { ID, Permission, Role } from 'appwrite';",
          "",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars',",
          "  fileId: ID.unique(),",
          "  file: input.files[0],",
          "  permissions: [Permission.read(Role.any())],",
          "});",
          "await tables.updateRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { avatarFileId: uploaded.$id },",
          "});"
        ].join("\n"),
        next: [
          "import { InputFile, ID } from 'node-appwrite';",
          "",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars',",
          "  fileId: ID.unique(),",
          "  file: InputFile.fromBuffer(buffer, filename),",
          "});"
        ].join("\n"),
        native: [
          "import { ID, Permission, Role } from 'react-native-appwrite';",
          "",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars',",
          "  fileId: ID.unique(),",
          "  file: { name: asset.fileName, type: asset.mimeType, size: asset.fileSize, uri: asset.uri },",
          "  permissions: [Permission.read(Role.any())],",
          "});",
          "await tables.updateRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { avatarFileId: uploaded.$id },",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Upload a 12 MB phone photo with updatePhoto. The request is refused before anything is stored. Then call deletePhoto and expect the Google picture back. The placeholder is now the photo, and it wins until the next upload."
  });
})();
