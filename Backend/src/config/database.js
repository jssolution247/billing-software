require("dotenv").config();

const { Sequelize } = require("sequelize");
const mysql2 = require("mysql2");

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 4000,
    dialect: "mysql",
    dialectModule: mysql2,

    dialectOptions:
      process.env.DB_SSL === "false"
        ? {}
        : { ssl: { rejectUnauthorized: true }
    },

    logging: false,

    define: {
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      underscored: false,
    },
  }
);

module.exports = sequelize;
