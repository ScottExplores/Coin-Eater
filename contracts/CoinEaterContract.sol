// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title CoinEater Game Contract
 * @notice A competitive game contract for Base Network where players stake ERC-20 tokens
 * @dev Handles staking, game rounds, and winner payouts (90% to winner, 10% to treasury)
 */
contract CoinEaterContract is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // Treasury address for collecting 10% fees
    address public treasury;
    
    // Fee percentage (10% = 1000 basis points)
    uint256 public constant TREASURY_FEE_BPS = 1000;
    uint256 public constant BPS_DENOMINATOR = 10000;

    // Round status enum
    enum RoundStatus { Waiting, Active, Completed }

    // Stake structure
    struct Stake {
        address player;
        address token;
        uint256 amount;
        uint256 initialMass;
        bool isEliminated;
    }

    // Round structure
    struct Round {
        uint256 id;
        RoundStatus status;
        uint256 totalPot;
        address winner;
        uint256 startTime;
        uint256 endTime;
        address[] players;
    }

    // State variables
    uint256 public currentRoundId;
    mapping(uint256 => Round) public rounds;
    mapping(uint256 => mapping(address => Stake)) public stakes;
    mapping(address => bool) public allowedTokens;

    // Events
    event RoundCreated(uint256 indexed roundId);
    event PlayerStaked(uint256 indexed roundId, address indexed player, address token, uint256 amount, uint256 mass);
    event PlayerEliminated(uint256 indexed roundId, address indexed player, address indexed eliminator);
    event RoundStarted(uint256 indexed roundId, uint256 startTime);
    event RoundEnded(uint256 indexed roundId, address indexed winner, uint256 prize);
    event PrizeClaimed(uint256 indexed roundId, address indexed winner, uint256 amount);
    event TokenAllowedUpdated(address indexed token, bool allowed);
    event TreasuryUpdated(address indexed newTreasury);

    constructor(address _treasury) Ownable(msg.sender) {
        require(_treasury != address(0), "Invalid treasury");
        treasury = _treasury;
    }

    /**
     * @notice Allow or disallow a token for staking
     * @param token The ERC-20 token address
     * @param allowed Whether the token is allowed
     */
    function setTokenAllowed(address token, bool allowed) external onlyOwner {
        allowedTokens[token] = allowed;
        emit TokenAllowedUpdated(token, allowed);
    }

    /**
     * @notice Update the treasury address
     * @param _treasury New treasury address
     */
    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid treasury");
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    /**
     * @notice Create a new game round
     * @return roundId The ID of the new round
     */
    function createRound() external onlyOwner returns (uint256) {
        currentRoundId++;
        rounds[currentRoundId] = Round({
            id: currentRoundId,
            status: RoundStatus.Waiting,
            totalPot: 0,
            winner: address(0),
            startTime: 0,
            endTime: 0,
            players: new address[](0)
        });
        emit RoundCreated(currentRoundId);
        return currentRoundId;
    }

    /**
     * @notice Stake tokens to join a game round
     * @param roundId The round to join
     * @param token The ERC-20 token to stake
     * @param amount The amount to stake
     */
    function stake(uint256 roundId, address token, uint256 amount) external nonReentrant {
        require(rounds[roundId].status == RoundStatus.Waiting, "Round not accepting stakes");
        require(allowedTokens[token], "Token not allowed");
        require(amount > 0, "Amount must be positive");
        require(stakes[roundId][msg.sender].amount == 0, "Already staked");

        // Transfer tokens from player
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        // Calculate initial mass (1 token = 10 mass units, min 50)
        uint256 mass = (amount / 1e17) * 10; // Assuming 18 decimals
        if (mass < 50) mass = 50;

        // Record stake
        stakes[roundId][msg.sender] = Stake({
            player: msg.sender,
            token: token,
            amount: amount,
            initialMass: mass,
            isEliminated: false
        });

        // Update round
        rounds[roundId].players.push(msg.sender);
        rounds[roundId].totalPot += amount;

        emit PlayerStaked(roundId, msg.sender, token, amount, mass);
    }

    /**
     * @notice Start a game round
     * @param roundId The round to start
     */
    function startRound(uint256 roundId) external onlyOwner {
        require(rounds[roundId].status == RoundStatus.Waiting, "Round not waiting");
        require(rounds[roundId].players.length >= 2, "Need at least 2 players");

        rounds[roundId].status = RoundStatus.Active;
        rounds[roundId].startTime = block.timestamp;

        emit RoundStarted(roundId, block.timestamp);
    }

    /**
     * @notice Record player elimination (called by game server)
     * @param roundId The round ID
     * @param eliminated The eliminated player
     * @param eliminator The player who eliminated them
     */
    function recordElimination(
        uint256 roundId,
        address eliminated,
        address eliminator
    ) external onlyOwner {
        require(rounds[roundId].status == RoundStatus.Active, "Round not active");
        require(!stakes[roundId][eliminated].isEliminated, "Already eliminated");
        require(!stakes[roundId][eliminator].isEliminated, "Eliminator is eliminated");

        stakes[roundId][eliminated].isEliminated = true;

        emit PlayerEliminated(roundId, eliminated, eliminator);
    }

    /**
     * @notice End a round and declare winner
     * @param roundId The round ID
     * @param winner The winning player
     */
    function endRound(uint256 roundId, address winner) external onlyOwner {
        require(rounds[roundId].status == RoundStatus.Active, "Round not active");
        require(!stakes[roundId][winner].isEliminated, "Winner was eliminated");

        rounds[roundId].status = RoundStatus.Completed;
        rounds[roundId].winner = winner;
        rounds[roundId].endTime = block.timestamp;

        // Calculate payouts
        uint256 totalPot = rounds[roundId].totalPot;
        uint256 treasuryFee = (totalPot * TREASURY_FEE_BPS) / BPS_DENOMINATOR;
        uint256 winnerPrize = totalPot - treasuryFee;

        // Get stake token (assuming all stakes use same token for simplicity)
        address token = stakes[roundId][winner].token;

        // Transfer treasury fee
        IERC20(token).safeTransfer(treasury, treasuryFee);

        // Transfer winner prize
        IERC20(token).safeTransfer(winner, winnerPrize);

        emit RoundEnded(roundId, winner, winnerPrize);
        emit PrizeClaimed(roundId, winner, winnerPrize);
    }

    /**
     * @notice Get round info
     * @param roundId The round ID
     */
    function getRound(uint256 roundId) external view returns (
        uint256 id,
        RoundStatus status,
        uint256 totalPot,
        address winner,
        uint256 startTime,
        uint256 endTime,
        uint256 playerCount
    ) {
        Round storage round = rounds[roundId];
        return (
            round.id,
            round.status,
            round.totalPot,
            round.winner,
            round.startTime,
            round.endTime,
            round.players.length
        );
    }

    /**
     * @notice Get player stake info
     * @param roundId The round ID
     * @param player The player address
     */
    function getStake(uint256 roundId, address player) external view returns (
        address token,
        uint256 amount,
        uint256 initialMass,
        bool isEliminated
    ) {
        Stake storage s = stakes[roundId][player];
        return (s.token, s.amount, s.initialMass, s.isEliminated);
    }
}
