import User from '../../models/user.model.js';
import comparePassword from '../../utils/password.util.js';
import generateAuthToken from '../../utils/token.util.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: INVALID_CREDENTIALS_MESSAGE,
      });
    }

    const passwordMatches = await comparePassword(password, user.password);

    if (!passwordMatches || user.status !== 'ACTIVE') {
      return res.status(401).json({
        success: false,
        message: INVALID_CREDENTIALS_MESSAGE,
      });
    }

    const token = generateAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export default login;
