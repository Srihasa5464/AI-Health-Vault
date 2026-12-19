import mysql.connector
import os
from dotenv import load_dotenv

load_dotenv()

def get_connection():
    try:
        connection = mysql.connector.connect(
            host=os.getenv("DB_HOST"),
            user=os.getenv("DB_USER"),
            password=os.getenv("DB_PASSWORD"),
            database=os.getenv("DB_NAME"),
            port=int(os.getenv("DB_PORT"))
        )

        print("AI Health Vault Database Connected Successfully!")
        return connection

    except mysql.connector.Error as error:
        print("Database Connection Failed:", error)
        return None


if __name__ == "__main__":
    connection = get_connection()

    if connection:
        connection.close()
        print("Database Connection Closed.")