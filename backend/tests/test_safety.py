"""Read-only safety checks using a standalone ASGI app; no existing database changes."""
import asyncio
import ast
import pathlib
import unittest
from fastapi import FastAPI
import httpx
from app.middleware.banking_safety import BankingSafetyMiddleware, AuthRateLimitMiddleware, banking_mutation_blocked
from app.core.config import Settings

class BankingSafetyTests(unittest.TestCase):
    def test_backend_source_parses(self):
        for filename in pathlib.Path('app').rglob('*.py'):
            ast.parse(filename.read_text(encoding='utf-8'), filename=str(filename))

    def test_money_routes_fail_closed(self):
        app = FastAPI()
        app.add_middleware(BankingSafetyMiddleware)
        @app.post('/api/v1/transfers')
        def transfer():
            self.fail('financial handler must not execute')
        async def check():
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://test') as client:
                for resource in ['transfers','deposits','withdrawals','payments']:
                    response = await client.post('/api/v1/'+resource,json={'amount':100})
                    self.assertEqual(response.status_code,503)
                    self.assertEqual(response.json()['code'],'BANKING_DEMONSTRATION_ONLY')
        asyncio.run(check())
        self.assertFalse(banking_mutation_blocked('GET','/api/v1/transactions'))
        self.assertFalse(banking_mutation_blocked('POST','/api/v1/auth/login'))
        self.assertFalse(banking_mutation_blocked('POST','/api/v1/demo/transfers'))
        self.assertFalse(banking_mutation_blocked('POST','/api/v1/demo/deposit-requests'))
        self.assertTrue(banking_mutation_blocked('POST','/api/v1/transfers'))

    def test_auth_throttle(self):
        app = FastAPI()
        app.add_middleware(AuthRateLimitMiddleware)
        @app.post('/api/v1/auth/login')
        def login():
            return {'detail':'test'}
        async def check():
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://test') as client:
                for _ in range(20):
                    self.assertEqual((await client.post('/api/v1/auth/login')).status_code,200)
                self.assertEqual((await client.post('/api/v1/auth/login')).status_code,429)
        asyncio.run(check())

    def test_production_rejects_unsafe_defaults(self):
        with self.assertRaises(ValueError):
            Settings(_env_file=None,ENVIRONMENT='production',ADMIN_EMAIL='owner@example.com',ADMIN_PASSWORD='example-password')

    def test_production_rejects_startup_administrator_bootstrap(self):
        with self.assertRaises(ValueError):
            Settings(_env_file=None,ENVIRONMENT='production',DEBUG=False,SECRET_KEY='a'*64,DATABASE_URL='postgresql://configured',ALLOWED_ORIGINS='https://bank.example.com',FRONTEND_URL='https://bank.example.com',MAIL_SERVER='smtp.example.com',MAIL_USERNAME='configured',ENABLE_ADMIN_BOOTSTRAP=True)

    def test_production_accepts_safe_demo_configuration(self):
        settings=Settings(_env_file=None,ENVIRONMENT='production',DEBUG=False,SECRET_KEY='a'*64,DATABASE_URL='postgresql://configured',ALLOWED_ORIGINS='https://bank.example.com',FRONTEND_URL='https://bank.example.com',MAIL_SERVER='smtp.example.com',MAIL_USERNAME='configured',ADMIN_EMAIL='owner@example.com',ADMIN_PASSWORD='example-password')
        self.assertFalse(settings.DEBUG)

if __name__ == '__main__':
    unittest.main()
