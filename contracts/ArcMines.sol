// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Mines: 25-tile grid with N mines. Player reveals tiles; each safe tile raises multiplier. Cash out anytime.
contract ArcMines {
    address public owner;
    uint256 public minBet = 1e17;
    uint256 public totalGames;
    struct Game { address player; uint256 bet; uint8 mineCount; uint256 revealed; bool[25] opened; bool[25] isMine; bool active; bool busted; uint256 cashedOut; uint256 at; }
    Game[] public games;
    mapping(address => uint256) public activeGame; // gameId+1
    event GameStarted(uint256 indexed id, address player, uint8 mines);
    event TileOpened(uint256 indexed id, uint8 tile, bool mine);
    event CashedOut(uint256 indexed id, uint256 payout);
    constructor() { owner = msg.sender; }
    receive() external payable {}
    function fundHouse() external payable {}
    function start(uint8 mineCount) external payable {
        require(msg.value >= minBet && mineCount >= 1 && mineCount <= 24, "Invalid");
        require(activeGame[msg.sender] == 0, "Finish current game");
        uint256 id = games.length;
        Game storage g = games.push();
        g.player = msg.sender; g.bet = msg.value; g.mineCount = mineCount; g.active = true; g.at = block.timestamp;
        // place mines pseudo-randomly
        uint256 placed; uint256 seed = uint256(keccak256(abi.encodePacked(block.timestamp, msg.sender, id)));
        while (placed < mineCount) { uint8 pos = uint8(seed % 25); if (!g.isMine[pos]) { g.isMine[pos]=true; placed++; } seed = uint256(keccak256(abi.encodePacked(seed))); }
        activeGame[msg.sender] = id + 1;
        emit GameStarted(id, msg.sender, mineCount);
    }
    function multiplierX100(uint256 id) public view returns (uint256) {
        Game storage g = games[id];
        uint256 safe = 25 - g.mineCount;
        if (g.revealed == 0) return 100;
        // product of (safe-i)/(25-i) inverted, with 1% edge. approx: 100 * 25^revealed / (prod of (safe count))... use simple incremental
        uint256 m = 100;
        for (uint256 i=0;i<g.revealed;i++){ m = m * (25 - i) / (safe - i); }
        return m * 99 / 100;
    }
    function open(uint256 id, uint8 tile) external {
        Game storage g = games[id];
        require(g.player == msg.sender && g.active && tile < 25 && !g.opened[tile], "Cannot open");
        g.opened[tile] = true;
        if (g.isMine[tile]) {
            g.active = false; g.busted = true; activeGame[msg.sender] = 0;
            emit TileOpened(id, tile, true);
        } else {
            g.revealed++;
            emit TileOpened(id, tile, false);
        }
    }
    function cashOut(uint256 id) external {
        Game storage g = games[id];
        require(g.player == msg.sender && g.active && g.revealed > 0, "Cannot cash out");
        uint256 payout = g.bet * multiplierX100(id) / 100;
        if (payout > address(this).balance) payout = address(this).balance;
        g.active = false; g.cashedOut = payout; activeGame[msg.sender] = 0;
        (bool ok,) = payable(msg.sender).call{value: payout}(""); require(ok,"f");
        emit CashedOut(id, payout);
    }
    function getGame(uint256 id) external view returns (address player, uint256 bet, uint8 mineCount, uint256 revealed, bool[25] memory opened, bool active, bool busted, uint256 cashedOut) {
        Game storage g = games[id]; return (g.player, g.bet, g.mineCount, g.revealed, g.opened, g.active, g.busted, g.cashedOut);
    }
    function myActiveGame(address u) external view returns (uint256) { return activeGame[u]; }
    function houseBalance() external view returns (uint256) { return address(this).balance; }
    function totalGamesCount() external view returns (uint256) { return games.length; }
}