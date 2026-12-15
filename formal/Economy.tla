---- MODULE Economy ----
EXTENDS Naturals, FiniteSets
CONSTANTS Sessions, Anchors
VARIABLES active, finalized, rewarded, balance, claimed, owned, placed
vars == <<active,finalized,rewarded,balance,claimed,owned,placed>>
Init == /\ active = {}
        /\ finalized = {}
        /\ rewarded = {}
        /\ balance = 0
        /\ claimed = 0
        /\ owned = 1
        /\ placed = {}
Start(s) == /\ s \in Sessions \ (active \cup finalized)
            /\ active' = {s}
            /\ finalized' = finalized \cup active
            /\ UNCHANGED <<rewarded,balance,claimed,owned,placed>>
Finish(s) == /\ s \in active
             /\ active' = active \ {s}
             /\ finalized' = finalized \cup {s}
             /\ rewarded' = rewarded \cup {s}
             /\ balance' = balance + 25
             /\ UNCHANGED <<claimed,owned,placed>>
Retry(s) == /\ s \in finalized
            /\ UNCHANGED vars
Claim == /\ balance >= 25
         /\ balance' = balance - 25
         /\ claimed' = claimed + 1
         /\ owned' = owned + 1
         /\ UNCHANGED <<active,finalized,rewarded,placed>>
Place(a) == /\ a \in Anchors \ placed
            /\ owned > 0
            /\ placed' = placed \cup {a}
            /\ owned' = owned - 1
            /\ UNCHANGED <<active,finalized,rewarded,balance,claimed>>
Remove(a) == /\ a \in placed
             /\ placed' = placed \ {a}
             /\ owned' = owned + 1
             /\ UNCHANGED <<active,finalized,rewarded,balance,claimed>>
Next == \/ \E s \in Sessions : Start(s) \/ Finish(s) \/ Retry(s)
        \/ Claim
        \/ \E a \in Anchors : Place(a) \/ Remove(a)
Spec == Init /\ [][Next]_vars
Safety == /\ Cardinality(active) <= 1
          /\ active \cap finalized = {}
          /\ rewarded \subseteq finalized
          /\ balance \in Nat
          /\ owned \in Nat
          /\ claimed \in Nat
          /\ placed \subseteq Anchors
          /\ balance + 25 * claimed = 25 * Cardinality(rewarded)
          /\ owned + Cardinality(placed) = 1 + claimed
====
