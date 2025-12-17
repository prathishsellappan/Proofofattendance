import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ethers } from 'ethers';
import { switchToAnvil } from '../utils/ethereum';

const API_URL = 'http://localhost:3000';

function OrganizerPortal() {
    const [auth, setAuth] = useState(null); // { token, user }
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [events, setEvents] = useState([]);
    const [newEvent, setNewEvent] = useState({ name: '', date: '' });
    const [wallet, setWallet] = useState(null);
    const [qrEvent, setQrEvent] = useState(null);
    const [qrData, setQrData] = useState(null);
    const [error, setError] = useState(null);

    // Global Error Handler for this component
    const handleError = (e) => {
        console.error(e);
        setError(e.message || "Unknown Error");
    };



    const fetchEvents = async (token) => {
        try {
            const res = await axios.get(`${API_URL}/events`, { headers: { Authorization: `Bearer ${token}` } });
            setEvents(res.data || []);
        } catch (e) {
            handleError(e);
        }
    };

    const connectWallet = async () => {
        try {
            if (!window.ethereum) throw new Error("No MetaMask found");
            await switchToAnvil(); // Force switch to Anvil
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            setWallet({ address: await signer.getAddress(), signer });
        } catch (e) {
            console.error("Wallet connect error", e);
            alert("Failed to connect wallet: " + e.message);
        }
    };

    // Auto-detect wallet change
    useEffect(() => {
        if (window.ethereum) {
            const handleAccountsChanged = (accounts) => {
                if (accounts.length > 0) {
                    console.log("Account changed:", accounts[0]);
                    connectWallet(); // Re-connect with new account
                } else {
                    setWallet(null);
                }
            };

            window.ethereum.on('accountsChanged', handleAccountsChanged);
            return () => {
                window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
            };
        }
    }, []);

    const createEvent = async () => {
        if (!wallet) return alert("Connect wallet first");
        try {
            // Simulation: using timestamp as ID
            const eventId = Math.floor(Date.now() / 1000);
            await axios.post(`${API_URL}/events`,
                { eventId, name: newEvent.name, date: newEvent.date, organizerWallet: wallet.address },
                { headers: { Authorization: `Bearer ${auth.token}` } }
            );
            fetchEvents(auth.token);
            setNewEvent({ name: '', date: '' }); // Reset form
        } catch (e) {
            alert(e.response?.data?.error || e.message);
        }
    };

    const generateQR = async (event) => {
        if (!wallet) return alert("Connect wallet to sign QR");
        try {
            const expiry = Math.floor(Date.now() / 1000) + 60; // 60s expiry
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "uint256"],
                [event.event_id, expiry]
            );
            const signature = await wallet.signer.signMessage(ethers.getBytes(messageHash));

            const data = JSON.stringify({
                eventId: event.event_id,
                expiry,
                signature,
                tokenURI: `https://example.com/badge/${event.event_id}` // Mock URI
            });
            setQrData(data);
            setQrEvent(event);
        } catch (e) {
            console.error(e);
            alert("Signing failed: " + e.message);
        }
    };

    const syncEvent = async (event) => {
        try {
            const res = await axios.post(`${API_URL}/events/${event.event_id}/sync`, {},
                { headers: { Authorization: `Bearer ${auth.token}` } }
            );
            alert(`Synced: ${res.data.status}`);
            fetchEvents(auth.token);
        } catch (e) {
            alert(e.response?.data?.error || e.message);
        }
    };

    if (error) {
        return (
            <div className="p-10 bg-red-100 text-red-900">
                <h2 className="text-2xl font-bold">Error</h2>
                <p>{error}</p>
                <button onClick={() => setError(null)} className="mt-4 bg-red-500 text-white p-2 rounded">Dismiss</button>
            </div>
        );
    }

    const [isRegistering, setIsRegistering] = useState(false);

    const handleAuth = async () => {
        const endpoint = isRegistering ? 'register' : 'login';
        const payload = { email, password };
        if (isRegistering) payload.role = 'organizer';

        try {
            const res = await axios.post(`${API_URL}/auth/${endpoint}`, payload);
            console.log("Auth Response:", res.data);

            // If registering, we just get success, need to login or auto-login
            if (isRegistering) {
                // Auto login after register
                const loginRes = await axios.post(`${API_URL}/auth/login`, { email, password });
                setAuth(loginRes.data);
                fetchEvents(loginRes.data.token);
            } else {
                if (res.data.user.role !== 'organizer') throw new Error('Not an organizer');
                setAuth(res.data);
                fetchEvents(res.data.token);
            }
        } catch (e) {
            console.error(e);
            alert((isRegistering ? 'Registration' : 'Login') + ' Failed: ' + (e.response?.data?.error || e.message));
        }
    };

    if (!auth) {
        return (
            <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded shadow text-center">
                <h2 className="text-xl mb-6 font-bold text-gray-800">{isRegistering ? 'Create Organizer Account' : 'Organizer Login'}</h2>

                <input className="border p-3 w-full mb-4 rounded" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
                <input className="border p-3 w-full mb-6 rounded" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />

                <button className="bg-blue-600 hover:bg-blue-700 text-white font-bold p-3 w-full rounded transition" onClick={handleAuth}>
                    {isRegistering ? 'Register New Account' : 'Login'}
                </button>

                <p className="mt-4 text-sm text-gray-600 cursor-pointer hover:underline" onClick={() => setIsRegistering(!isRegistering)}>
                    {isRegistering ? 'Already have an account? Login' : 'Need an account? Register'}
                </p>
            </div>
        );
    }

    return (
        <div className="p-6">
            <h2 className="text-2xl mb-4">Organizer Portal</h2>

            <div className="flex justify-between items-center mb-6">
                <div>
                    {!wallet && <button onClick={connectWallet} className="bg-orange-500 text-white px-4 py-2 rounded">Connect Wallet</button>}
                    {wallet && (
                        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative">
                            <strong className="font-bold">Connected Wallet: </strong>
                            <span className="block sm:inline font-mono">{wallet.address}</span>
                            <p className="text-xs text-green-800 mt-1">Switch in MetaMask to change.</p>
                        </div>
                    )}
                </div>
                <button onClick={() => setAuth(null)} className="text-red-500 text-sm underline">Logout</button>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-md mb-8 border-l-4 border-green-500">
                <h3 className="text-xl font-bold mb-4 text-gray-800">Create New Event</h3>
                <div className="flex flex-col md:flex-row gap-4">
                    <input className="border p-2 rounded flex-1" value={newEvent.name} placeholder="Event Name" onChange={e => setNewEvent({ ...newEvent, name: e.target.value })} />
                    <input className="border p-2 rounded w-48" value={newEvent.date} placeholder="Date" onChange={e => setNewEvent({ ...newEvent, date: e.target.value })} />
                    <button onClick={createEvent} className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded font-bold transition">Create Event</button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <h3 className="text-xl font-bold mb-4 text-gray-800">Event Dashboard</h3>
                    {events.length === 0 && (
                        <div className="p-8 text-center text-gray-500 bg-gray-100 rounded border border-dashed border-gray-300">
                            <p>No events found.</p>
                            <p className="text-sm">Create your first event above to manage it!</p>
                        </div>
                    )}
                    {events.map(e => (
                        <div key={e.event_id} className="border p-4 mb-4 rounded-lg bg-white shadow-sm hover:shadow-md transition">
                            <div className="flex justify-between items-start mb-2">
                                <div>
                                    <p className="font-bold text-lg text-indigo-700">{e.name}</p>
                                    <p className="text-xs text-gray-400 font-mono">ID: {e.event_id}</p>
                                </div>
                                <span className={`px-2 py-1 rounded text-xs font-bold ${e.synced ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                    {e.synced ? 'Synced On-Chain' : 'Pending Sync'}
                                </span>
                            </div>
                            <p className="text-gray-600 mb-4">Date: {e.date}</p>
                            <div className="flex space-x-2">
                                <button onClick={() => generateQR(e)} className="flex-1 bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded text-sm font-medium transition">
                                    Generate QR Key
                                </button>
                                <button onClick={() => syncEvent(e)} className="flex-1 bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded text-sm font-medium transition" disabled={e.synced}>
                                    {e.synced ? 'Synced' : 'Sync Registrations'}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                {qrData && (
                    <div className="bg-white p-4 rounded shadow text-center h-fit">
                        <h3 className="font-bold mb-2">Claim Badge for: {qrEvent?.name}</h3>
                        <div className="my-4 bg-gray-100 p-4 rounded border font-mono text-xs break-all overflow-y-auto max-h-48 text-left">
                            {qrData}
                        </div>
                        <div className="bg-blue-50 text-blue-800 p-3 rounded text-sm">
                            <p className="font-bold">Simulated QR Scan</p>
                            <p>1. Copy the JSON text above.</p>
                            <p>2. Go to <strong>Student Portal</strong>.</p>
                            <p>3. Paste it into the Claim box.</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default OrganizerPortal;
