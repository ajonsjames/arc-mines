"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "start", type: "function", stateMutability: "payable", inputs: [{ name: "mineCount", type: "uint8" }], outputs: [] },
  { name: "open", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "tile", type: "uint8" }], outputs: [] },
  { name: "cashOut", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "fundHouse", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "multiplierX100", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "getGame", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "player", type: "address" }, { name: "bet", type: "uint256" }, { name: "mineCount", type: "uint8" }, { name: "revealed", type: "uint256" }, { name: "opened", type: "bool[25]" }, { name: "active", type: "bool" }, { name: "busted", type: "bool" }, { name: "cashedOut", type: "uint256" }] },
  { name: "myActiveGame", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "owner", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

export default function App() {
  const { address, isConnected } = useAccount();
  const [bet, setBet] = useState("1");
  const [mines, setMines] = useState(3);
  const { data: active, refetch: rActive } = useReadContract({ address: ADDR, abi: ABI, functionName: "myActiveGame", args: address ? [address] : undefined, query: { enabled: !!address } });
  const gid = active && active > 0n ? active - 1n : undefined;
  const { data: g, refetch: rG } = useReadContract({ address: ADDR, abi: ABI, functionName: "getGame", args: gid !== undefined ? [gid] : undefined, query: { enabled: gid !== undefined } });
  const { data: mult, refetch: rM } = useReadContract({ address: ADDR, abi: ABI, functionName: "multiplierX100", args: gid !== undefined ? [gid] : undefined, query: { enabled: gid !== undefined } });
  const { data: owner } = useReadContract({ address: ADDR, abi: ABI, functionName: "owner" });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rActive(); rG(); rM(); reset(); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isOwner = address?.toLowerCase() === owner?.toLowerCase();
  const inGame = g && g[5];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">💣</span><span className="font-bold text-lg">Arc Mines</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-md mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-red-400 to-rose-500 bg-clip-text text-transparent">Mines 💣</h1><p className="text-gray-400 text-sm mt-1">Reveal gems, avoid mines, cash out anytime</p></div>
        {busy && <div className="text-center text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        {inGame ? <div className="space-y-4">
          <div className="flex justify-between items-center bg-gray-900 border border-gray-800 rounded-xl px-4 py-3"><span className="text-sm text-gray-400">{g![3].toString()} gems · {g![2]} mines</span><span className="font-bold text-green-400">{mult?(Number(mult)/100).toFixed(2):"1.00"}x</span></div>
          <div className="grid grid-cols-5 gap-2">{g![4].map((opened,i)=><button key={i} onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"open",args:[gid!,i]})} disabled={busy||opened} className={`aspect-square rounded-lg text-xl flex items-center justify-center ${opened?"bg-green-500/20 border border-green-500":"bg-gray-800 hover:bg-gray-700"}`}>{opened?"💎":"?"}</button>)}</div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"cashOut",args:[gid!]})} disabled={busy||g![3]===0n} className="w-full py-3 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":`Cash Out (${g?(Number(formatEther(g[1]))*Number(mult||100n)/100).toFixed(3):"0"} USDC)`}</button>
        </div> : <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Mines: {mines}</label><input type="range" min="1" max="24" value={mines} onChange={e=>setMines(Number(e.target.value))} className="w-full accent-red-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Bet (USDC)</label><input value={bet} onChange={e=>setBet(e.target.value)} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-red-500" /></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"start",args:[mines],value:parseEther(bet||"0")})} disabled={!isConnected||busy} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-red-400 to-rose-500 text-white hover:opacity-90 disabled:opacity-40">{!isConnected?"Connect Wallet":busy?"...":"💣 Start Game"}</button>
        </div>}
        {isOwner && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"fundHouse",value:parseEther("100")})} disabled={busy} className="w-full py-2 bg-gray-800 text-gray-400 rounded-xl text-sm hover:bg-gray-700">Owner: fund house +100</button>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-red-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
