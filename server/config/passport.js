import passport from 'passport';
import { Strategy as JwtStrategy, ExtractJwt } from 'passport-jwt';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User from '../models/User.js';

const configurePassport = () => {
  // JWT Strategy — extract from Authorization Bearer header
  const jwtOptions = {
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: process.env.JWT_SECRET,
    algorithms: ['HS256'],
  };

  passport.use(
    'jwt',
    new JwtStrategy(jwtOptions, async (payload, done) => {
      try {
        const user = await User.findById(payload.sub).select('-password -refreshToken').lean();
        if (!user) return done(null, false, { message: 'User not found' });
        if (!user.isVerified) return done(null, false, { message: 'Email not verified' });
        return done(null, user);
      } catch (err) {
        return done(err, false);
      }
    })
  );

  // Google OAuth2 Strategy
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(
      'google',
      new GoogleStrategy(
        {
          clientID: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          callbackURL: process.env.GOOGLE_CALLBACK_URL,
          scope: ['profile', 'email'],
        },
        async (accessToken, refreshToken, profile, done) => {
          try {
            const email = profile.emails[0].value;
            let user = await User.findOne({ email });

            if (user) {
              // Update avatar if changed
              if (!user.avatar && profile.photos[0]?.value) {
                user.avatar = profile.photos[0].value;
                await user.save();
              }
              return done(null, user);
            }

            // Create new user from Google profile
            user = await User.create({
              name: profile.displayName,
              email,
              avatar: profile.photos[0]?.value || '',
              role: 'student',
              isVerified: true, // Google emails are pre-verified
              password: Math.random().toString(36), // Random password for OAuth users
            });

            return done(null, user);
          } catch (err) {
            return done(err, false);
          }
        }
      )
    );
  }

  passport.serializeUser((user, done) => done(null, user._id || user.id));
  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findById(id).select('-password -refreshToken').lean();
      done(null, user);
    } catch (err) {
      done(err, null);
    }
  });
};

export default configurePassport;
