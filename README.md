# Proof-of-Attendance DApp

A full-stack DApp for tracking event attendance using Soulbound NFTs. 

## Features
- **Organizer Portal**: Create events, manage registrations, generate QR codes.
- **Student Portal**: Connect wallet, register for events, claim badges via QR.
- **Soulbound Tokens**: Badges are tracking on-chain and cannot be transferred.
- **Hybrid Architecture**: Web2 backend for user management + Web3 contract for trust/verification.

## Prerequisites
- Node.js (v18+)
- Foundry (forge, anvil)
- Metamask or similar browser wallet

## Setup & Run Locally

### 1. Start Local Blockchain
Run a local Anvil node in a terminal:
```bash
anvil
```
Default RPC: `http://127.0.0.1:8545`

### 2. Deploy Smart Contract
In a new terminal, deploy the contract:
```bash
cd contracts
forge script script/DeployBadge.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```
Note the deployed address (e.g., `0x5fbdb...`).

### 3. Start Backend
Configure `.env` in `backend/.env` with the contract address.
```bash
cd backend
npm install
npm start
```
API runs on `http://localhost:3000`.

### 4. Start Frontend
Update `frontend/src/pages/StudentPortal.jsx` or `.env` with contract address if needed.
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## Usage Flow
1. **Organizer**: Open Frontend. Login/Register. Create Event.
2. **Student**: Open Frontend. Login/Register. Register for Event.
3. **Organizer**: Click "Sync Registrations" for the event.
4. **Organizer**: Click "Generate QR".
5. **Student**: Copy the QR JSON data (simulation of scanning).
6. **Student**: Go to Connect Wallet -> Claim Badge -> Paste Data -> Claim.
7. **Verify**: Use Verification Page with Contract Address and Token ID (starts at 0).
