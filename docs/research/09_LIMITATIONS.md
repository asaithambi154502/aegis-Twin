# 09. Limitations

Scientific integrity requires explicit documentation of the clinical, data, and algorithmic limitations of the AEGIS research prototype:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         EXPLICIT PROJECT LIMITATIONS                        │
├────┬─────────────────────────────┬──────────────────────────────────────────┤
│ #  │ Domain                      │ Documented Clinical & Technical Limit    │
├────┼─────────────────────────────┼──────────────────────────────────────────┤
│ 1  │ Small Sample Size (P002)    │ Mendeley ARDS cohort comprises only N=50 │
│    │                             │ patients; 100% holdout accuracy reflects │
│    │                             │ small sample separability, not perfection│
├────┼─────────────────────────────┼──────────────────────────────────────────┤
│ 2  │ Administrative EHR (P003)   │ UCI Diabetes cohort is retrospective     │
│    │                             │ billing data; cannot forecast minute-by- │
│    │                             │ minute continuous glycemic trajectories. │
├────┼─────────────────────────────┼──────────────────────────────────────────┤
│ 3  │ Non-Patient-Specific 3D Mesh│ The 3D twin uses procedural geometry,   │
│    │                             │ not individualized CT/MRI segmentation.  │
├────┼─────────────────────────────┼──────────────────────────────────────────┤
│ 4  │ Empirical Drug Progression  │ The tri-phasic pharmacodynamic curve     │
│    │                             │ f(t) is an empirical model, not a full   │
│    │                             │ compartmental pharmacokinetic simulation.│
├────┼─────────────────────────────┼──────────────────────────────────────────┤
│ 5  │ Regulatory Classification   │ AEGIS is a research prototype and is NOT │
│    │                             │ FDA/CE-marked for autonomous dosing or   │
│    │                             │ unsupervised clinical decision-making.   │
└────┴─────────────────────────────┴──────────────────────────────────────────┘
```
