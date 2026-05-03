"""
Cryptography utilities using a system secret key.
All encryption (PINs, documents) uses AES-256-CBC with a single server-side key.
"""
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives import padding
import hashlib
import os
import base64

# System secret key — used for ALL encryption (PINs, vault documents).
# In production, load from an environment variable.
SYSTEM_SECRET = os.getenv("SYSTEM_SECRET_KEY", "NeuroScreenSystemSecret2024!@#")


def _system_key() -> bytes:
    """Derive a 32-byte AES key from the system secret."""
    return hashlib.sha256(SYSTEM_SECRET.encode()).digest()


def encrypt_data(data: str) -> str:
    """
    Encrypt a string using AES-256-CBC with the system secret key.
    Returns a base64-encoded string (IV + ciphertext).
    """
    key = _system_key()
    iv = os.urandom(16)

    padder = padding.PKCS7(128).padder()
    padded_data = padder.update(data.encode()) + padder.finalize()

    cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
    encryptor = cipher.encryptor()
    encrypted = encryptor.update(padded_data) + encryptor.finalize()

    return base64.b64encode(iv + encrypted).decode()


def decrypt_data(encrypted_data: str) -> str:
    """
    Decrypt a base64-encoded AES-256-CBC ciphertext using the system secret key.
    """
    try:
        combined = base64.b64decode(encrypted_data)
        iv = combined[:16]
        encrypted = combined[16:]

        key = _system_key()

        cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
        decryptor = cipher.decryptor()
        padded_data = decryptor.update(encrypted) + decryptor.finalize()

        unpadder = padding.PKCS7(128).unpadder()
        data = unpadder.update(padded_data) + unpadder.finalize()

        return data.decode()
    except Exception as e:
        raise ValueError(f"Decryption failed: {str(e)}")
