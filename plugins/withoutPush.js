const { withEntitlementsPlist } = require('expo/config-plugins');

// expo-notifications asks Apple for push messages, which a free Apple account can't sign.
// StillOnIt only uses reminders made on the phone, so it doesn't need them.
module.exports = (config) =>
  withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
