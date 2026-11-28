import { Router } from 'express';
import login from './login.controller.js';
import { validateLoginRequest } from './login.validation.js';

const router = Router();

router.post('/login', validateLoginRequest, login);

export default router;
