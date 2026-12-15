---- MODULE Focus ----
EXTENDS Naturals, FiniteSets
CONSTANT Sessions
VARIABLES active, finalized, rewarded, balance
vars == <<active, finalized, rewarded, balance>>
Init == /\ active = {}
        /\ finalized = {}
        /\ rewarded = {}
        /\ balance = 0
Start(s) == /\ s \in Sessions \ (active \cup finalized)
            /\ active' = {s}
            /\ finalized' = finalized \cup active
            /\ UNCHANGED <<rewarded,balance>>
Finish(s) == /\ s \in active
             /\ active' = active \ {s}
             /\ finalized' = finalized \cup {s}
             /\ rewarded' = rewarded \cup {s}
             /\ balance' = balance + 25
Retry(s) == /\ s \in finalized
            /\ UNCHANGED vars
Next == \E s \in Sessions : Start(s) \/ Finish(s) \/ Retry(s)
Spec == Init /\ [][Next]_vars
Safety == /\ Cardinality(active) <= 1
          /\ active \cap finalized = {}
          /\ rewarded \subseteq finalized
          /\ balance = 25 * Cardinality(rewarded)
====
