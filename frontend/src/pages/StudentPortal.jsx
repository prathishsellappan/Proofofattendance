import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ethers } from 'ethers';
import AttendanceBadgeABI from '../abis/AttendanceBadge.json';
import { switchToAnvil } from '../utils/ethereum';

const API_URL = 'http://localhost:3000';
const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || "0x5fbdb2315678afecb367f032d93f642f64180aa3";

function StudentPortal() {
    const [auth, setAuth] = useState(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [events, setEvents] = useState([]);
    const [wallet, setWallet] = useState(null);
    const [qrInput, setQrInput] = useState('');
    const [status, setStatus] = useState('');

    const login = async () => {
        // Simplified login/register flow
        try {
            const res = await axios.post(`${API_URL}/auth/login`, { email, password });
            if (res.data.user.role !== 'student') return alert('Not a student');
            setAuth(res.data);
            fetchEvents();
        } catch (e) {
            alert('Login failed. Trying registration...');
            try {
                await axios.post(`${API_URL}/auth/register`, { email, password, role: 'student' });
                const res = await axios.post(`${API_URL}/auth/login`, { email, password });
                setAuth(res.data);
                fetchEvents();
            } catch (regErr) {
                alert('Registration failed: ' + regErr.message);
            }
        }
    };

    const fetchEvents = async () => {
        const res = await axios.get(`${API_URL}/events`);
        setEvents(res.data);
    };

    const connectWallet = async () => {
        if (window.ethereum) {
            await switchToAnvil(); // Force switch to Anvil
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            setWallet({ address: await signer.getAddress(), signer, provider });
        }
    };

    useEffect(() => {
        if (window.ethereum) {
            window.ethereum.on('accountsChanged', (accounts) => {
                if (accounts.length > 0) {
                    connectWallet();
                } else {
                    setWallet(null);
                }
            });
        }
    }, []);

    const registerForEvent = async (event) => {
        if (!auth) return alert("Login first");
        if (!wallet) return alert("Connect wallet first");
        try {
            await axios.post(`${API_URL}/events/${event.event_id}/register`,
                { walletAddress: wallet.address },
                { headers: { Authorization: `Bearer ${auth.token}` } }
            );
            alert("Registered!");
        } catch (e) {
            alert(e.response?.data?.error || e.message);
        }
    };

    const claimBadge = async () => {
        if (!wallet) return alert("Connect wallet");
        try {
            const data = JSON.parse(qrInput);
            setStatus("Claiming...");

            const contract = new ethers.Contract(CONTRACT_ADDRESS, AttendanceBadgeABI.abi, wallet.signer);

            const tx = await contract.claimBadge(
                data.eventId,
                data.expiry,
                data.signature,
                data.tokenURI
            );
            await tx.wait();
            setStatus("Badge Claimed! Transaction: " + tx.hash);
        } catch (e) {
            console.error(e);
            setStatus("Error: " + (e.reason || e.message));
        }
    };

    if (!auth) {
        return (
            <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded shadow">
                <h2 className="text-xl mb-4">Student Login</h2>
                <input className="border p-2 w-full mb-2" placeholder="Email" onChange={e => setEmail(e.target.value)} />
                <input className="border p-2 w-full mb-2" type="password" placeholder="Password" onChange={e => setPassword(e.target.value)} />
                <button className="bg-blue-600 text-white p-2 w-full rounded" onClick={login}>Login / Register</button>
            </div>
        );
    }

    return (
        <div className="p-6">
            <h2 className="text-2xl mb-4">Student Portal</h2>
            {!wallet && <button onClick={connectWallet} className="bg-orange-500 text-white px-4 py-2 rounded mb-4">Connect Wallet</button>}
            {wallet && <p className="mb-4 text-green-600">Connected: {wallet.address}</p>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-4 rounded shadow">
                    <h3 className="font-bold mb-4">Available Events</h3>
                    {events.map(e => (
                        <div key={e.event_id} className="border-b py-2 flex justify-between items-center">
                            <div>
                                <p className="font-bold">{e.name}</p>
                                <p className="text-sm text-gray-500">{e.date}</p>
                            </div>
                            <button onClick={() => registerForEvent(e)} className="bg-indigo-600 text-white px-3 py-1 rounded text-sm">Register</button>
                        </div>
                    ))}
                </div>

                <div className="bg-white p-4 rounded shadow">
                    <h3 className="font-bold mb-4">Claim Attendance</h3>
                    <textarea
                        className="w-full border p-2 h-32 mb-2 text-sm font-mono"
                        placeholder="Paste QR Data JSON here (simulating scan)"
                        value={qrInput}
                        onChange={e => setQrInput(e.target.value)}
                    />
                    <button onClick={claimBadge} className="bg-green-600 text-white px-4 py-2 w-full rounded">Claim Badge</button>
                    {status && <p className="mt-2 text-sm font-mono break-all bg-gray-100 p-2">{status}</p>}
                </div>
            </div>
        </div>
    );
}

export default StudentPortal;
