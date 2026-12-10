const { User, Role } = require('../../models');
const { hashPassword } = require('../../utils/password');
const { STATUS, activeWhere } = require('../../utils/status');

async function listUsers() {
    const users = await User.findAll({
        where: activeWhere(),
        attributes: [
            'user_id',
            'title',
            'username',
            'email',
            'date_of_birth',
            'mobile_number',
            'blood_group',
            'licence',
            'id_proof',
            'salary',
            'role_id',
            'status',
            'created_at'
        ],
        include: [
            {
                model: Role,
                as: 'role',
                required: false,
                attributes: ['role_id', 'role_name']
            }
        ],
        order: [['user_id', 'DESC']]
    });

    return users.map((u) => {
        const plain = u.get({ plain: true });
        return {
            user_id: plain.user_id,
            title: plain.title || '',
            username: plain.username,
            email: plain.email,
            date_of_birth: plain.date_of_birth || null,
            mobile_number: plain.mobile_number || '',
            blood_group: plain.blood_group || '',
            licence: plain.licence || '',
            id_proof: plain.id_proof || '',
            salary: Number(plain.salary || 0),
            role_id: plain.role_id,
            role_name: plain.role?.role_name || '-',
            status: plain.status,
            created_at: plain.created_at
        };
    });
}

async function createUser(
    {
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
    },
    transaction
) {
    const trimmedUsername = String(username || '').trim();
    if (!trimmedUsername) {
        throw new Error('Username is required.');
    }

    const existing = await User.findOne({
        where: activeWhere({ username: trimmedUsername }),
        transaction
    });
    if (existing) {
        throw new Error('Username already exists.');
    }

    const salaryAmount = Number(salary || 0);
    if (!Number.isFinite(salaryAmount) || salaryAmount < 0) {
        throw new Error('Salary must be a valid non-negative amount.');
    }

    return User.create({
        title: String(title || '').trim() || null,
        username: trimmedUsername,
        email: String(email || '').trim(),
        date_of_birth: date_of_birth || null,
        mobile_number: String(mobile_number || '').trim() || null,
        blood_group: String(blood_group || '').trim() || null,
        licence: String(licence || '').trim() || null,
        id_proof: String(id_proof || '').trim() || null,
        salary: salaryAmount,
        password_hash: password ? await hashPassword(password) : '',
        role_id: role_id ? Number(role_id) : null,
        status: STATUS.ACTIVE
    }, { transaction });
}

async function deleteUser(userId) {
    const user = await User.findOne({
        where: activeWhere({ user_id: Number(userId) })
    });

    if (!user) {
        throw new Error('User not found.');
    }

    await user.update({ status: STATUS.DELETED });
    return true;
}

async function upsertByRoleId(roleId, { username, email, password }, transaction) {
    if (!username) return;

    const existing = await User.findOne({
        where: activeWhere({ role_id: roleId }),
        transaction
    });

    if (existing) {
        const updates = {
            username,
            email: email || ''
        };
        if (password) {
            updates.password_hash = await hashPassword(password);
        }
        await existing.update(updates, { transaction });
        return existing;
    }

    return createUser({ username, email, password, role_id: roleId }, transaction);
}

module.exports = {
    listUsers,
    createUser,
    upsertByRoleId,
    deleteUser
};
