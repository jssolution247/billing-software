const userService = require('../../services/auth/user');
const asyncHandler = require('../../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
    const users = await userService.listUsers();
    res.json({ success: true, users });
});

const create = asyncHandler(async (req, res) => {
    const {
        title,
        username,
        email,
        date_of_birth,
        mobile_number,
        blood_group,
        licence,
        id_proof,
        salary,
        password,
        confirmPassword,
        role_id
    } = req.body;

    if (!password || String(password).length < 4) {
        return res.status(400).json({
            success: false,
            error: 'Password must be at least 4 characters.'
        });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
        return res.status(400).json({
            success: false,
            error: 'Password and Confirm Password do not match.'
        });
    }

    const user = await userService.createUser({
        title,
        username,
        email,
        date_of_birth,
        mobile_number,
        blood_group,
        licence,
        id_proof,
        salary,
        password,
        role_id
    });

    res.status(201).json({
        success: true,
        user: {
            user_id: user.user_id,
            title: user.title,
            username: user.username,
            email: user.email,
            date_of_birth: user.date_of_birth,
            mobile_number: user.mobile_number,
            blood_group: user.blood_group,
            licence: user.licence,
            id_proof: user.id_proof,
            salary: Number(user.salary || 0),
            role_id: user.role_id
        }
    });
});

const remove = asyncHandler(async (req, res) => {
    await userService.deleteUser(req.params.id);
    res.json({ success: true, message: 'User deleted successfully' });
});

module.exports = { list, create, remove };
