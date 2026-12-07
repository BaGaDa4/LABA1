const { getDb } = require('../db');

// В БД хранится только SHA-256 хэш refresh-токена
class RefreshToken {
  static async save(userId, tokenHash, expiresAt) {
    await getDb().query(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [userId, tokenHash, expiresAt]
    );
  }

  static async find(tokenHash) {
    const [rows] = await getDb().query(
      'SELECT user_id, expires_at FROM refresh_tokens WHERE token_hash = ? AND expires_at > NOW()',
      [tokenHash]
    );
    return rows[0] || null;
  }

  static async remove(tokenHash) {
    const [result] = await getDb().query('DELETE FROM refresh_tokens WHERE token_hash = ?', [tokenHash]);
    return result.affectedRows > 0;
  }
}

module.exports = RefreshToken;