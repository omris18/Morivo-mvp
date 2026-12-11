// Never trust a profile document or request body for platform privileges.
// Firebase supplies these claims in the verified authentication token.
const MASTER_EMAIL = 'omris18@gmail.com';
function isMasterToken(token) {
  return token?.email_verified === true && typeof token.email === 'string'
    && token.email.toLowerCase() === MASTER_EMAIL;
}
function canManageExperience(auth, experience) {
  return !!auth?.uid && (experience?.ownerUid === auth.uid || isMasterToken(auth.token));
}
// A real Morivo account (email and password, Google or Apple) - not the anonymous sign-in every
// visitor gets automatically. Creating, editing and publishing experiences needs one; joining
// one as a participant doesn't.
function isAccount(auth) {
  return !!auth?.uid && auth.token?.firebase?.sign_in_provider !== 'anonymous';
}
const ACCOUNT_NEEDED = 'Creating and managing experiences needs an account - sign in with email and password or Google.';
module.exports = {MASTER_EMAIL, isMasterToken, canManageExperience, isAccount, ACCOUNT_NEEDED};
