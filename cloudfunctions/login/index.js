/**
 * login cloud function
 *
 * Runs with admin privileges, so it can create the `users` collection
 * automatically on first launch — something the miniprogram client SDK cannot do.
 *
 * Returns: { openid, appid, profile, isNewUser }
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const appid = wxContext.APPID;

  if (!openid) {
    return { success: false, error: 'no_openid' };
  }

  let profile = null;
  let isNewUser = false;

  try {
    // Query by _openid (cloud functions use the real field, not auto-filter)
    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .limit(1)
      .get();

    if (userRes.data && userRes.data.length > 0) {
      // Returning user — update last login time
      profile = userRes.data[0];
      await db.collection('users').doc(profile._id).update({
        data: { lastLoginAt: db.serverDate() },
      });
    } else {
      // New user — generate a random display name, create record
      isNewUser = true;
      const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
      const defaultNickname = '用户' + randomSuffix;

      const addRes = await db.collection('users').add({
        data: {
          _openid: openid,
          nickname: defaultNickname,
          avatarUrl: '',
          points: 0,
          balance: 0,
          createdAt: db.serverDate(),
          lastLoginAt: db.serverDate(),
        },
      });
      profile = {
        _id: addRes._id,
        _openid: openid,
        nickname: defaultNickname,
        avatarUrl: '',
        points: 0,
        balance: 0,
      };
    }
  } catch (err) {
    console.error('[login CF] user upsert failed:', JSON.stringify(err));
    // Still return openid even if upsert fails
    return { success: false, openid, appid, error: err.message || JSON.stringify(err) };
  }

  return {
    success: true,
    openid,
    appid,
    profile,
    isNewUser,
  };
};
