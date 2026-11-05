require('dotenv').config({ path: '/Users/santhosnagans/Desktop/MadebyU/backend/.env' });
const mysql = require('mysql2/promise');

async function test() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });
        console.log("Success");
        const [rows] = await connection.execute('SELECT * FROM users');
        console.log("Users:", rows);
        connection.end();
    } catch(err) {
        console.error("DB Error:", err);
    }
}
test();
